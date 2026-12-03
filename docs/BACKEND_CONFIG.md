# Backend configuration

`src/main/resources/application.properties` contains public defaults and environment
placeholders. It is versioned and included in the JAR. Never put real credentials
there. Database password (`SPRING_DATASOURCE_PASSWORD`) and JWT key (`JWT_SECRET`)
have no shared fallback values; schema management defaults to `validate`.

## Local development

Before updating an older checkout, copy its old ignored
`src/main/resources/application.properties` to `config/application.properties`
without overwriting an existing external file. Git can replace ignored files
when a path becomes tracked. Do this before pulling the new public defaults.

From `CreaTShop-server/creatshop`, Spring Boot automatically reads the optional
external file `config/application.properties`. This file is ignored by Git and
excluded from the Docker build context.

For a fresh clone, run the following from the repository root.

```powershell
Set-Location CreaTShop-server/creatshop
if (!(Test-Path config/application.properties)) {
    New-Item -ItemType Directory -Path config -Force | Out-Null
    Copy-Item src/main/resources/application.properties.example config/application.properties
}
```

Set the MySQL URL, username and password in the external file. Use a database
with the current schema and apply the required migrations to existing databases.
For an empty local demo database, use the [current demo schema](../CreaTShop-server/creatshop/database/demo/01-schema.sql)
and optional [synthetic seed](../CreaTShop-server/creatshop/database/demo/02-seed.sql).
Set `auth.token.jwtSecret` to a private base64 key of at least 32 random bytes.
You can also supply the environment variables used in the template. To set
`JWT_SECRET` for the current PowerShell session, generate a key locally.

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
$env:JWT_SECRET = [Convert]::ToBase64String($bytes)
```

Keep the existing JWT key when migrating a working installation; changing it
invalidates existing sessions. PowerShell `$env:` settings only apply to the current
process and its children; a new terminal does not retain them. To persist OAuth
credentials locally, set `app.oauth2.google.client-id`,
`app.oauth2.google.client-secret`, `app.oauth2.facebook.client-id` and
`app.oauth2.facebook.client-secret` in the ignored external file. Copy the actual
console values without surrounding `< >` or quotes. Restart the backend after
changing these settings, then start a new login from the shop rather than reloading
an old provider error page. Never commit or share Client Secrets.

Build and run from `CreaTShop-server/creatshop`.

```powershell
.\mvnw.cmd -DskipTests package
java -jar .\target\creatshop-0.0.1-SNAPSHOT.jar --spring.jpa.hibernate.ddl-auto=validate
```

On Linux or macOS, use `sh ./mvnw -DskipTests package` and
`java -jar target/creatshop-0.0.1-SNAPSHOT.jar --spring.jpa.hibernate.ddl-auto=validate`.

To start the built JAR from the repository root, specify the external directory.

```shell
java -jar CreaTShop-server/creatshop/target/creatshop-0.0.1-SNAPSHOT.jar --spring.config.additional-location=optional:file:./CreaTShop-server/creatshop/config/ --spring.jpa.hibernate.ddl-auto=validate
```

Do not overwrite an existing external file when updating the repository. The
working directory determines where Spring Boot searches for `config/`.

## Docker and production

For a new local Docker installation, follow [the synthetic demo setup](SYNTHETIC_DEMO.md).
The default `docker-compose.yml` mounts the legacy `db/init/init.sql`, which
predates the current schema. Its MySQL service leaves the declared named volume
unmounted. Verify a backup and migration before recreating that service with
changed mounts. Keep the existing DB password and JWT key for an existing volume.
When starting Java directly, supply environment variables or the external
properties file. Compose `.env` files are read by Compose.

To enable external providers for testing, follow [external-provider acceptance](EXTERNAL_ACCEPTANCE.md).

For production, inject secrets through the deployment environment/secret store or
mount an external properties file read-only and point
`SPRING_CONFIG_ADDITIONAL_LOCATION` to it. Apply required database migrations before
starting with `validate`. Forward the OAuth, Cloudinary and VNPay variables from
the [example properties](../CreaTShop-server/creatshop/src/main/resources/application.properties.example)
explicitly to the container when enabled.

Previously built JARs may still contain the old embedded configuration. Do not
publish those artifacts. Do not run `mvn clean` while using a JAR under `target/`;
stop the intended process first. If an old artifact or credential was shared,
rotate the affected secrets; moving configuration alone does not revoke them.
