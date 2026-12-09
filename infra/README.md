# Despliegue de Casino Cloud

Usa **AWS runtime** desde `main` en GitHub Actions para operar el entorno compartido en Ohio (`us-east-2`). Abre el [portal de Casino Cloud](https://d14ulqzswcq7hi.cloudfront.net/) al terminar el arranque. La operación en AWS se inicia por despacho manual.

## Operar desde GitHub Actions

1. Abre [AWS runtime](https://github.com/sebaveaa/casino-simulator/actions/workflows/aws-runtime.yml), selecciona **Run workflow** y elige `main`.
2. Selecciona una operación y espera a que termine. Desde la terminal, el equivalente es `gh workflow run aws-runtime.yml --ref main -f operation=up`. Sustituye `up` por la operación que necesites.

| Operación | Cuándo usarla | Resultado |
| --- | --- | --- |
| `up` | Para desarrollo, pruebas o la evaluación | Recrea el entorno con el digest de la última versión publicada. En la prueba de AWS tardó unos siete minutos. |
| `deploy` | Para publicar la primera versión o una revisión nueva de `main` | Valida la revisión, usa su SHA como etiqueta de ECR, ejecuta la migración como tarea ECS y actualiza la API y el worker al mismo digest. Publica el frontend y guarda el manifiesto de la versión si pasan los checks. |
| `down` | Al terminar la sesión | Cierra la ruta pública a la API, deja que ECS apague las tareas y elimina ECS, ALB, Valkey y su VPC. |

Después de `up` o `deploy`, comprueba que el portal carga y que [`/health`](https://d14ulqzswcq7hi.cloudfront.net/health) devuelve `200` con PostgreSQL y Redis sanos. Para validar una versión, abre Carreras en dos sesiones, confirma que ambas reciben la misma ronda y verifica que una apuesta se liquide en el historial.

Después de `down`, espera que el portal devuelva `200` y `/health` devuelva `503`. Confirma en AWS que ya no existan el clúster y los servicios ECS, el ALB ni el caché del proyecto. El frontend, la URL de CloudFront, los datos de Supabase, las imágenes en ECR y el estado en S3 se conservan. El almacenamiento y las solicitudes de los recursos persistentes pueden seguir consumiendo crédito.

## Operar desde Bash

Usa el script que ejecuta el workflow. Comprueba que el checkout y la revisión que vas a publicar correspondan a `main`, que no haya una ejecución activa de **AWS runtime** y que `aws sts get-caller-identity --profile yelou` identifique la cuenta del entorno. La exclusión de GitHub solo abarca ejecuciones de GitHub Actions.

```bash
export AWS_PROFILE=yelou
export AWS_REGION=us-east-2
export TF_STATE_BUCKET=NOMBRE_DEL_BUCKET_DE_ESTADO
bash scripts/casino-runtime.sh up
```

El script requiere AWS CLI, Terraform, `jq` y `curl`. Para `deploy`, instala también las dependencias con `npm ci` y verifica que Docker Buildx pueda construir para `linux/arm64`. Sustituye `up` por `deploy` o `down` según la tabla. Al ejecutar desde Git Bash en Windows, usa `MSYS2_ARG_CONV_EXCL='*'` si Git Bash convierte argumentos de AWS o rutas del contenedor.

Si Terraform no lee la sesión de `aws login`, usa estas credenciales temporales en un subshell. Ejecuta el bloque con las variables de configuración del ejemplo anterior. Mantén `set -x` desactivado para evitar que las credenciales aparezcan en los logs. Comprueba que la vigencia que indica `Expiration` cubra toda la operación. Si la vigencia restante es corta, espera a que AWS CLI renueve la sesión de credenciales o ejecuta la operación desde GitHub Actions.

```bash
(
  set -e
  casino_aws_session=$(aws configure export-credentials --profile yelou --format process)
  AWS_ACCESS_KEY_ID=$(jq -er .AccessKeyId <<< "$casino_aws_session")
  AWS_SECRET_ACCESS_KEY=$(jq -er .SecretAccessKey <<< "$casino_aws_session")
  AWS_SESSION_TOKEN=$(jq -er .SessionToken <<< "$casino_aws_session")
  export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN
  bash scripts/casino-runtime.sh up
)
```

## Diagnosticar una ejecución fallida

- Si Docker Desktop devuelve `401 Unauthorized` al subir a ECR después de iniciar sesión, prueba con un `DOCKER_CONFIG` temporal que apunte al mismo motor de Docker. Usa el endpoint del contexto actual como `DOCKER_HOST` dentro de esa sesión y retira el archivo de credenciales al terminar. Este reintento permitió publicar la imagen desde Git Bash en Windows.
- Si la creación se detiene antes de arrancar los servicios, revisa el primer error de Terraform. Si ElastiCache queda en `create-failed`, consulta sus eventos y CloudTrail. Confirma si el caché aparece en `terraform state list` antes de decidir cómo recuperar el recurso.
- Si falla la migración, revisa la tarea ECS y sus logs en `/ecs/casino-cloud`. Si falla `/health`, revisa ECS, el target group del ALB y los checks de PostgreSQL y Redis. El manifiesto de la versión se actualiza después de verificar el despliegue.
- Si se interrumpió `up`, `deploy` o `down`, comprueba los recursos desplegados en AWS y ejecuta `terraform -chdir=infra state list`. Un estado parcial puede contener `module.runtime` sin el output de ECS que usa `down`. En ese caso, prepara un plan con `enabled=false`, `start_services=false`, `publish_api=false` y el `image_uri` del manifiesto. Revisa que solo se eliminen recursos de `module.runtime` antes de aplicar ese plan.
- Si las credenciales caducan al guardar el estado y Terraform escribe `infra/errored.tfstate`, conserva el archivo y renueva las credenciales. Antes de volver a aplicar, comprueba que no haya otra operación activa y que el archivo de recuperación tenga el mismo `lineage` y un `serial` posterior al estado remoto. Si quedó el bloqueo de la ejecución fallida, verifica su ID y retíralo con `terraform -chdir=infra force-unlock ID`. Guarda la recuperación con `terraform -chdir=infra state push errored.tfstate` y vuelve a ejecutar la operación. Mantén ambos estados fuera de Git y de los logs.

## Preparación

1. Crea un bucket S3 privado y versionado para el estado. Habilita el cifrado y el bloqueo de acceso público. Configura en GitHub `TF_STATE_BUCKET` con el nombre de ese bucket y `AWS_REGION` con la región del entorno.
2. Inicializa Terraform con `terraform -chdir=infra init -backend-config=bucket=NOMBRE_DEL_BUCKET -backend-config=region=REGION`. Usamos la llave `casino-cloud/terraform.tfstate` y el bloqueo nativo de S3. La identidad que ejecute Terraform necesita leer y escribir el estado, y crear y borrar su archivo de bloqueo.
3. Crea los parámetros SecureString `/casino-cloud/database-url` y `/casino-cloud/jwt-secret` en SSM, en la región del entorno, con la clave administrada predeterminada de SSM. Usa la URL del pooler de sesión de Supabase con `sslmode=verify-full` y `sslrootcert=/app/certs/supabase-prod-ca.crt` como parámetros de consulta. La imagen incluye la [CA pública oficial de Supabase](https://supabase.com/docs/guides/integrations/build-a-supabase-oauth-integration/database-token-access-for-trusted-partners#step-4-connect) en esa ruta para la API, el worker y la migración. La cuenta de base de datos debe tener permisos sobre el esquema de este entorno, incluidas las migraciones. La clave JWT debe tener al menos 32 caracteres. Terraform solo conoce los nombres y ARN de estos parámetros.
4. Configura la identidad de GitHub Actions en `AWS_ROLE_ARN` con OIDC. El entorno `casino-cloud-aws` acepta despliegues desde `main`. La identidad necesita acceso al estado, al manifiesto de versión y a los recursos que administra Terraform. Antes de crear el rol de ejecución de ECS, debe existir el límite de permisos `casino-cloud-task-execution-boundary`, con acceso de lectura a los parámetros SSM y de uso a ECR y CloudWatch para el proyecto.
5. Si Terraform administra el presupuesto, configura el secreto `AWS_BUDGET_EMAIL` en el entorno `casino-cloud-aws` de GitHub o exporta `TF_VAR_budget_email` para cada operación local. El presupuesto mensual predeterminado es USD 6 antes de créditos y tiene una alerta de gasto real al 50 %. Si ya existe un presupuesto administrado por separado, conserva `budget_email` omitido. La misma dirección recibe las alarmas de errores de la API (README §9): después de cada `up`, o de un `deploy` con el entorno apagado, confirma la suscripción desde el correo que envía AWS.

En Ohio, el rol de GitHub requiere `ec2:GetManagedPrefixListEntries` sobre la lista administrada `com.amazonaws.global.cloudfront.origin-facing`. Para aprovisionar el endpoint privado de Valkey, concede `ec2:CreateVpcEndpoint` para el servicio de ElastiCache Serverless y para la VPC, subredes y grupos de seguridad con la etiqueta `Project=casino-cloud`. Permite etiquetar el endpoint de ElastiCache durante su creación y consultar los grupos de seguridad de la VPC del proyecto con `ec2:GetSecurityGroupsForVpc`. Consulta la [política de referencia de ElastiCache](https://docs.aws.amazon.com/aws-managed-policy/latest/reference/AmazonElastiCacheFullAccess.html).

Las alarmas de errores necesitan que el rol de GitHub cree, consulte, etiquete y borre el tópico `casino-cloud-alarms` y su suscripción (`sns:CreateTopic`, `sns:DeleteTopic`, `sns:GetTopicAttributes`, `sns:SetTopicAttributes`, `sns:Subscribe`, `sns:Unsubscribe`, `sns:GetSubscriptionAttributes`, `sns:ListTagsForResource`, `sns:TagResource`), las alarmas `casino-cloud-*` (`cloudwatch:PutMetricAlarm`, `cloudwatch:DeleteAlarms`, `cloudwatch:DescribeAlarms`, `cloudwatch:ListTagsForResource`, `cloudwatch:TagResource`) y el filtro de métricas del grupo `/ecs/casino-cloud` (`logs:PutMetricFilter`, `logs:DeleteMetricFilter`, `logs:DescribeMetricFilters`). Sin esos permisos, `up` y `deploy` fallan al iniciar los servicios.

Revisa el plan antes de aplicar. Si trabajas en otra región, alinea `aws_region`, la región de CI y los permisos regionales de los roles. La distribución CloudFront es global.

## Estado del entorno

Terraform conserva ECR, el bucket privado del frontend y CloudFront con `enabled=false`. En el primer `deploy` crea esos recursos y publica la imagen ARM64. Luego crea la red y las tareas con `enabled=true`, `start_services=false` y `publish_api=false`. Después de la migración inicia los servicios y publica la API con `start_services=true` y `publish_api=true`. `down` despublica la API antes de aplicar `enabled=false`.

El frontend usa la URL de CloudFront con el prefijo `/api` en `VITE_API_URL`. CloudFront reescribe ese prefijo y reenvía el tráfico al ALB sin caché, con las cabeceras de autorización. CloudFront atiende HTTPS al navegador y el ALB admite tráfico desde la red de CloudFront. Si el equipo dispone de un dominio de origen y un certificado regional de ACM, configura `origin_domain` y `origin_certificate_arn` y apunta el DNS al ALB activo para usar HTTPS también entre CloudFront y el balanceador. Sin ese par, ese tramo usa HTTP.
