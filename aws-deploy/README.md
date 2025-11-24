# AWS Deployment

Esta carpeta contiene los archivos necesarios para deployar los microservicios en AWS ECS Fargate.

## Archivos incluidos

- **13 task definitions JSON**: Configuración de cada servicio (API, worker, admin) con variables de entorno, CPU, memoria y logs.
- **register-task-definitions.ps1**: Script para registrar todos los task definitions en AWS.
- **sqs-policy.json**: Política de acceso SQS/SNS (ya aplicada en AWS).

## Proceso de deployment

### 1. Subir imágenes a ECR

Cuando haya cambios en el código de un servicio:

```powershell
docker build -t <service-name> ./services/<service-name>
docker tag <service-name>:latest 811104757854.dkr.ecr.us-east-1.amazonaws.com/<service-name>:latest
docker push 811104757854.dkr.ecr.us-east-1.amazonaws.com/<service-name>:latest
```

Ejemplo para account-service:
```powershell
docker build -t account-service ./services/account-service
docker tag account-service:latest 811104757854.dkr.ecr.us-east-1.amazonaws.com/account-service:latest
docker push 811104757854.dkr.ecr.us-east-1.amazonaws.com/account-service:latest
```

### 2. Registrar task definitions

```powershell
cd aws-deploy
.\register-task-definitions.ps1
```

### 3. Actualizar servicios ECS

- Si los servicios ya existen: AWS ECS los actualizará automáticamente con las nuevas task definitions.
- Si es un deployment nuevo: Crear servicios desde la consola AWS usando los task definitions registrados.

## Notas

- Las variables de entorno están embebidas en cada task definition JSON.
- La infraestructura (RDS, SQS, SNS, ECR, VPC) debe existir previamente.
- Los archivos `.env` y `temp-*.json` son obsoletos y pueden eliminarse.
