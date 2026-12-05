#!/usr/bin/env bash
set -Eeuo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

die() {
  printf '%s\n' "$*" >&2
  exit 1
}

operation=${1:-}
case "$operation" in
  up|deploy|down) ;;
  *) die 'Usage: casino-runtime.sh up|deploy|down' ;;
esac

: "${TF_STATE_BUCKET:?Set TF_STATE_BUCKET to the bootstrap state bucket}"
export AWS_REGION="${AWS_REGION:-us-east-2}"
export AWS_DEFAULT_REGION="$AWS_REGION"
export AWS_PAGER=''
export TF_IN_AUTOMATION=1
if [[ -z "${AWS_ACCESS_KEY_ID:-}" && -z "${AWS_WEB_IDENTITY_TOKEN_FILE:-}" ]]; then
  export AWS_PROFILE="${AWS_PROFILE:-yelou}"
fi

release_key=casino-cloud/current-release.json
release_url="s3://$TF_STATE_BUCKET/$release_key"

tf() {
  terraform -chdir=infra "$@"
}

outputs() {
  tf output -json
}

output() {
  jq -er --arg name "$1" '.[$name].value // empty' <<< "$state"
}

apply_state() {
  local enabled=$1 start_services=$2 publish_api=$3 image_uri=$4
  local -a args=(
    -var "aws_region=$AWS_REGION" -var "enabled=$enabled" \
    -var "start_services=$start_services" -var "publish_api=$publish_api"
  )
  if [[ -n "$image_uri" ]]; then
    args+=(-var "image_uri=$image_uri")
  fi
  tf apply -input=false -auto-approve -lock-timeout=5m "${args[@]}"
  state=$(outputs)
}

current_release() {
  local key
  key=$(aws s3api list-objects-v2 --bucket "$TF_STATE_BUCKET" --prefix "$release_key" \
    --query 'Contents[0].Key' --output text)
  if [[ "$key" == "$release_key" ]]; then
    aws s3 cp "$release_url" - --only-show-errors | jq -er '.image_uri'
  fi
}

build_image() {
  local repo_url=$1 tag=$2 registry repo_name digest digests
  registry=${repo_url%%/*}
  repo_name=${repo_url#*/}

  # An immutable tag may already exist if a previous deployment failed after the push.
  digests=$(aws ecr batch-get-image --repository-name "$repo_name" --image-ids "imageTag=$tag")
  digest=$(jq -r '.images[0].imageId.imageDigest // empty' <<< "$digests")
  if [[ -z "$digest" ]]; then
    jq -e '.failures | length == 1 and all(.[]; .failureCode == "ImageNotFound")' \
      <<< "$digests" > /dev/null || die 'Could not resolve the release image in ECR'
    aws ecr get-login-password | docker login --username AWS --password-stdin "$registry" >&2
    docker buildx build --platform linux/arm64 --provenance=false --sbom=false \
      --tag "$repo_url:$tag" --push . >&2
    digest=$(aws ecr describe-images --repository-name "$repo_name" --image-ids "imageTag=$tag" \
      --query 'imageDetails[0].imageDigest' --output text)
  fi
  [[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] || die 'ECR returned an invalid image digest'
  printf '%s@%s\n' "$repo_url" "$digest"
}

run_migration() {
  local image_uri=$1 definition=$2 current_image network task status cluster
  cluster=$(output ecs_cluster_name)
  task=$(aws ecs describe-task-definition --task-definition "$definition" --query taskDefinition)
  current_image=$(jq -er '.containerDefinitions[0].image' <<< "$task")
  if [[ "$current_image" != "$image_uri" ]]; then
    # Use the candidate image with the existing migration role, networking and SSM bindings.
    task=$(jq -c --arg image "$image_uri" '
      {family, taskRoleArn, executionRoleArn, networkMode, containerDefinitions,
       volumes, placementConstraints, requiresCompatibilities, cpu, memory,
       pidMode, ipcMode, proxyConfiguration, inferenceAccelerators, ephemeralStorage,
       runtimePlatform, enableFaultInjection}
      | with_entries(select(.value != null))
      | .containerDefinitions[0].image = $image
    ' <<< "$task")
    definition=$(aws ecs register-task-definition --cli-input-json "$task" \
      --query 'taskDefinition.taskDefinitionArn' --output text)
  fi

  network=$(jq -nc --argjson subnets "$(output subnet_ids)" --arg security_group "$(output security_group_id)" \
    '{awsvpcConfiguration: {subnets: $subnets, securityGroups: [$security_group], assignPublicIp: "ENABLED"}}')
  task=$(aws ecs run-task --cluster "$cluster" --launch-type FARGATE \
    --task-definition "$definition" --network-configuration "$network")
  task=$(jq -er 'select(.failures | length == 0) | .tasks[0].taskArn' <<< "$task") \
    || die 'ECS could not start the migration task'
  aws ecs wait tasks-stopped --cluster "$cluster" --tasks "$task"
  status=$(aws ecs describe-tasks --cluster "$cluster" --tasks "$task" \
    --query 'tasks[0].containers[0].exitCode' --output text)
  [[ "$status" == 0 ]] || die "Migration task failed ($task). Check its CloudWatch logs."
}

check_services() {
  local cluster api worker api_definition worker_definition
  cluster=$(output ecs_cluster_name)
  api=$(output api_service_name)
  worker=$(output worker_service_name)
  api_definition=$(output api_task_definition_arn)
  worker_definition=$(output worker_task_definition_arn)

  aws ecs wait services-stable --cluster "$cluster" --services "$api" "$worker"
  # A rolled-back ECS service may also be stable. Verify both desired revisions.
  aws ecs describe-services --cluster "$cluster" --services "$api" "$worker" \
    | jq -e --arg api "$api_definition" --arg worker "$worker_definition" '
      (.failures | length == 0) and
      ([.services[] | select(.runningCount > 0) | .taskDefinition] | sort) == ([$api, $worker] | sort)
    ' > /dev/null || die 'API and worker are not both running the intended task definitions'
}

check_public_api() {
  local public_url path
  public_url=$(output public_url)
  for path in /health /api/health; do
    curl --fail --silent --show-error --max-time 10 --retry 6 --retry-all-errors \
      --retry-delay 5 "$public_url$path" \
      | jq -e '.status == "ok" and .checks.postgres and .checks.redis' > /dev/null
  done
}

publish_frontend() {
  local bucket distribution public_url invalidation
  bucket=$(output frontend_bucket_name)
  distribution=$(output cloudfront_distribution_id)
  public_url=$(output public_url)
  # Upload assets first so the old and new index can both be served during a rollout.
  aws s3 sync frontend/dist "s3://$bucket" --exclude index.html --only-show-errors
  aws s3 cp frontend/dist/index.html "s3://$bucket/index.html" \
    --cache-control no-cache --content-type text/html --only-show-errors
  invalidation=$(aws cloudfront create-invalidation --distribution-id "$distribution" \
    --paths '/*' --query 'Invalidation.Id' --output text)
  aws cloudfront wait invalidation-completed --distribution-id "$distribution" --id "$invalidation"
  curl --fail --silent --show-error --max-time 10 "$public_url/" > /dev/null
}

tf init -input=false -backend-config="bucket=$TF_STATE_BUCKET" -backend-config="region=$AWS_REGION"
state=$(outputs)
previous_image=$(current_release)

case "$operation" in
  up)
    [[ -n "$previous_image" ]] || die 'No successful release exists yet. Run deploy first.'
    apply_state true true true "$previous_image"
    check_services
    check_public_api
    ;;
  deploy)
    # The first release must bootstrap ECR and the stable CloudFront distribution before building.
    if ! output ecr_repository_url > /dev/null; then
      apply_state false false false ''
    fi
    version=$(git rev-parse HEAD)
    image=$(build_image "$(output ecr_repository_url)" "$version")
    public_url=$(output public_url)
    VITE_API_URL="$public_url/api" npm run build -w frontend

    if ! output migration_task_definition_arn > /dev/null; then
      apply_state true false false "$image"
    fi
    run_migration "$image" "$(output migration_task_definition_arn)"
    apply_state true true true "$image"
    check_services
    check_public_api
    publish_frontend
    jq -nc --arg image_uri "$image" --arg git_sha "$version" '{image_uri: $image_uri, git_sha: $git_sha}' \
      | aws s3 cp - "$release_url" --content-type application/json --only-show-errors
    ;;
  down)
    if output ecs_cluster_name > /dev/null; then
      if jq -e '.api_published.value' <<< "$state" > /dev/null; then
        # Close the CloudFront API route before stopping tasks. ECS then allows SIGTERM handling.
        apply_state true true false "$(output image_uri)"
      fi
      apply_state false false false "$previous_image"
    fi
    ;;
esac

printf 'Casino Cloud %s completed. Public URL: %s\n' "$operation" "$(output public_url || printf 'not provisioned')"
