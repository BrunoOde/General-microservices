# Script para registrar todas las Task Definitions en ECS
# Ejecutar desde la carpeta aws-deploy

Write-Host "=== Registrando Task Definitions en ECS ===" -ForegroundColor Green

$taskDefinitions = @(
    "task-definition-user-service.json",
    "task-definition-user-service-admin.json",
    "task-definition-account-service.json",
    "task-definition-account-service-admin.json",
    "task-definition-account-service-worker.json",
    "task-definition-opportunity-service.json",
    "task-definition-opportunity-service-admin.json",
    "task-definition-opportunity-service-worker.json",
    "task-definition-notification-service.json",
    "task-definition-notification-service-worker.json",
    "task-definition-audit-service.json",
    "task-definition-audit-service-worker.json",
    "task-definition-api-gateway.json"
)

foreach ($taskDef in $taskDefinitions) {
    Write-Host "`nRegistrando: $taskDef" -ForegroundColor Cyan
    $result = aws ecs register-task-definition --cli-input-json file://$taskDef --region us-east-1 2>&1
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✓ $taskDef registrada exitosamente" -ForegroundColor Green
    } else {
        Write-Host "✗ Error al registrar $taskDef" -ForegroundColor Red
        Write-Host $result -ForegroundColor Red
    }
}

Write-Host "`n=== Verificando Task Definitions registradas ===" -ForegroundColor Green
aws ecs list-task-definitions --region us-east-1 --family-prefix user-service
aws ecs list-task-definitions --region us-east-1 --family-prefix account-service
aws ecs list-task-definitions --region us-east-1 --family-prefix opportunity-service
aws ecs list-task-definitions --region us-east-1 --family-prefix notification-service
aws ecs list-task-definitions --region us-east-1 --family-prefix audit-service
aws ecs list-task-definitions --region us-east-1 --family-prefix api-gateway

Write-Host "`n✓ Todas las Task Definitions registradas!" -ForegroundColor Green
