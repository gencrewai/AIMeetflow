# meetflow local stack

```bash
# 1. Copy .env.example to .env at project root
cp ../../.env.example ../../.env

# 2. Start infra services only
docker compose up -d postgres redis minio minio-init

# 3. Start full stack (after Wave 2 apps exist)
docker compose up -d

# 4. Tail logs
docker compose logs -f api worker web

# 5. Stop and remove volumes
docker compose down -v
```

Ports: web=3030, api=4030, postgres=5432, redis=6379, minio=9100/9101
