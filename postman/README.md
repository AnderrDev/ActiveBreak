# Pruebas con Postman

- `ActiveBreak.postman_collection.json`: una petición por endpoint (57, más el login del usuario de prueba y 4 pruebas de los videos de las pausas), con tests de código HTTP y formato de respuesta.
- `ActiveBreak-local.postman_environment.json`: entorno «ActiveBreak local» (`baseUrl` y el admin de prueba).

La colección crea sus propios datos en cada ejecución (correo, rol, categoría y NIT válido distintos) y al final los elimina, así que se puede ejecutar muchas veces seguidas.

## 1. Levantar la API

```bash
docker compose up --build -d
```

## 2. Crear el admin de prueba (una sola vez por base de datos)

Usa el correo y la contraseña del entorno (`adminEmail` / `adminPassword`). Son datos **solo de prueba local**; cámbialos en el entorno si quieres.

```bash
curl -s -X POST http://localhost:3000/api/users -H "Content-Type: application/json" -d '{"name":"Admin Postman","email":"admin.postman@example.com","password":"AdminPostman2026","healthLevel":"medium"}'
```

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "UPDATE users SET role_id=(SELECT id FROM roles WHERE name='"'"'admin'"'"') WHERE email='"'"'admin.postman@example.com'"'"';"'
```

## 3. Ejecutar

1. En Postman: **Import** y arrastra los dos archivos `.json` de esta carpeta.
2. Selecciona el entorno **ActiveBreak local** (arriba a la derecha).
3. Clic derecho en la colección **ActiveBreak API** → **Run collection** → **Run ActiveBreak API**.

Las peticiones deben ejecutarse **en orden** (cada carpeta usa los ids que guarda la anterior). Para probar una petición suelta, ejecuta antes «0. Estado» y «1. Autenticación».

| Carpeta | Qué prueba |
| --- | --- |
| 0. Estado | `GET /health` (público) |
| 1. Autenticación | Registro de un usuario nuevo y login del admin y del usuario |
| 2 – 10 | Crear, listar, obtener y actualizar cada recurso, con el token del dueño o del admin según los permisos |
| 11. Eliminaciones | Borra lo creado en orden de dependencias |
