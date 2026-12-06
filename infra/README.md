# Despliegue de Casino Cloud

`infra/` conserva ECR, el bucket privado del frontend y la distribución CloudFront en un mismo estado remoto. El módulo `runtime` solo existe con `enabled=true`. Incluye la VPC, el ALB, ElastiCache para Valkey y las tareas ECS Fargate. Supabase se administra por separado y conserva las rondas, apuestas y movimientos cuando se elimina el módulo.

## Preparación

1. Crea un bucket S3 privado y versionado para el estado. Habilita el cifrado y el bloqueo de acceso público. Configura en GitHub `TF_STATE_BUCKET` con el nombre de ese bucket y `AWS_REGION` con la región del entorno.
2. Inicializa Terraform con `terraform -chdir=infra init -backend-config=bucket=NOMBRE_DEL_BUCKET -backend-config=region=REGION`. Usamos la llave `casino-cloud/terraform.tfstate` y el bloqueo nativo de S3. La identidad que ejecute Terraform necesita leer y escribir el estado, y crear y borrar su archivo de bloqueo.
3. Crea los parámetros SecureString `/casino-cloud/database-url` y `/casino-cloud/jwt-secret` en SSM, en la región del entorno, con la clave administrada predeterminada de SSM. Usa la URL del pooler de sesión de Supabase con `sslmode=verify-full` y `sslrootcert=/app/certs/supabase-prod-ca.crt` como parámetros de consulta. La imagen incluye la [CA pública oficial de Supabase](https://supabase.com/docs/guides/integrations/build-a-supabase-oauth-integration/database-token-access-for-trusted-partners#step-4-connect) en esa ruta para la API, el worker y la migración. La cuenta de base de datos debe tener permisos sobre el esquema de este entorno, incluidas las migraciones. La clave JWT debe tener al menos 32 caracteres. Terraform solo conoce los nombres y ARN de estos parámetros.
4. Configura la identidad de GitHub Actions en `AWS_ROLE_ARN` con OIDC. El entorno `casino-cloud-aws` acepta despliegues desde `main`. La identidad necesita acceso al estado, al manifiesto de versión y a los recursos que administra Terraform. Antes de crear el rol de ejecución de ECS, debe existir el límite de permisos `casino-cloud-task-execution-boundary`, con acceso de lectura a los parámetros SSM y de uso a ECR y CloudWatch para el proyecto.
5. Si Terraform administra el presupuesto, configura el secreto `AWS_BUDGET_EMAIL` en el entorno `casino-cloud-aws` de GitHub o exporta `TF_VAR_budget_email` para cada operación local. El presupuesto mensual predeterminado es USD 6 antes de créditos y tiene una alerta de gasto real al 50 %. Si ya existe un presupuesto administrado por separado, conserva `budget_email` omitido.

Revisa el plan antes de aplicar. El entorno usa `us-east-2` (Ohio) por defecto. Si trabajas en otra región, alinea `aws_region`, la región de CI y los permisos regionales de los roles. La distribución CloudFront es global.

## Encender y apagar

En GitHub Actions, ejecuta **AWS runtime** desde `main`. El flujo `deploy` valida el commit, construye la imagen y aplica las migraciones. Luego actualiza ambos servicios, publica el frontend y guarda el digest de la última versión verificada. Usa `up` para volver a encender esa versión y `down` para apagar el entorno.

Para operar desde Bash con las herramientas locales y el bucket ya creado, ejecuta `AWS_PROFILE=yelou TF_STATE_BUCKET=NOMBRE_DEL_BUCKET bash scripts/casino-runtime.sh up`. Sustituye `up` por `deploy` o `down` según la operación. Para `deploy` local también se requieren Node, las dependencias instaladas y Docker Buildx con soporte ARM64. Define `AWS_REGION` si usas otra región.

Si la versión de Terraform instalada no reconoce la sesión de `aws login`, usa GitHub Actions para operar el entorno. Para una validación local, `aws configure export-credentials --profile yelou --format process` permite cargar las credenciales temporales en el proceso hijo de Terraform. Evita mostrar o guardar el JSON que devuelve ese comando.

- El primer encendido crea los recursos persistentes con `enabled=false` y publica una imagen ARM64 en ECR. Con `enabled=true`, `start_services=false` y `publish_api=false`, Terraform crea la red y las definiciones de tareas. La aplicación se activa tras completar la migración, con `start_services=true` y `publish_api=true`.
- Para apagar, aplica primero `publish_api=false` con el entorno activo y deja terminar el trabajo en curso. Aplica después `enabled=false`, conservando el digest de la imagen publicada. Los servicios Fargate, el ALB y ElastiCache salen del plan. La URL de CloudFront, la base de datos, los objetos y las imágenes siguen disponibles.
- Para reencender, usa el digest que ya se publicó con `enabled=true`, `start_services=true` y `publish_api=true`. Verifica `/health` por HTTPS, la visualización de una misma ronda en dos clientes y la liquidación de una apuesta.

El frontend usa la URL de CloudFront con el prefijo `/api` en `VITE_API_URL`. CloudFront reescribe ese prefijo y reenvía el tráfico al ALB sin caché, con las cabeceras de autorización. CloudFront atiende HTTPS al navegador y el ALB admite tráfico desde la red de CloudFront. Si el equipo dispone de un dominio de origen y un certificado regional de ACM, configura `origin_domain` y `origin_certificate_arn` y apunta el DNS al ALB activo para usar HTTPS también entre CloudFront y el balanceador. Sin ese par, ese tramo usa HTTP.
