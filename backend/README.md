# СберУлыбка Backend

## Запуск

Перейдите в корень проекта и введите в PowerShell:

```powershell
$env:SMILE_LAN_IP = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null } | Select-Object -First 1).IPv4Address.IPAddress
docker compose -f docker-compose.yml -f compose.mobile.yaml up -d --build --wait
cd frontend
npm.cmd ci
$env:EXPO_NO_DOTENV = '1'
$env:EXPO_PUBLIC_DGIS_API_KEY = ''
$env:EXPO_PUBLIC_API_BASE_URL = "http://$($env:SMILE_LAN_IP):8280"
$env:REACT_NATIVE_PACKAGER_HOSTNAME = $env:SMILE_LAN_IP
npm.cmd run start -- --go --lan --port 8281
```

Сброс Марины и Артёма из корня: `docker compose exec -T api python seed.py --reset-demo`. Созданные участниками аккаунты сохраняются.

## Архитектура

В FastAPI маршруты и Pydantic-схемы задают HTTP-контракт. Сервис рассчитывает прогресс, уведомления и рейтинг. Репозиторий выполняет операции PostgreSQL. Транзакционная блокировка применяется отдельно для каждого аккаунта. Миграция переносит историю прежнего демо в аккаунт Марины. Пароли хешируются Argon2, в таблице сеансов хранится только дайджест токена. Общий рейтинг показывает имена и очки, а чеки читает только их владелец.
