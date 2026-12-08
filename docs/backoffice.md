# Backoffice del casino

El panel `/admin` está disponible para `operator` y `admin`. Al iniciar sesión con uno de esos roles, el enlace **Operaciones** aparece en la navegación. El panel y su API usan el frontend, Fastify y PostgreSQL del despliegue actual.

## Asignar acceso

El registro público crea cuentas `player`. Una persona con acceso interno autorizado a PostgreSQL asigna el rol después de que la cuenta exista. En `psql`, puede introducir el correo de la cuenta sin guardarlo en el script.

```sql
\prompt 'Correo de la cuenta: ' staff_email
UPDATE users SET role = 'operator' WHERE email = lower(trim(:'staff_email'))
RETURNING id, role;
```

Para otorgar el rol de administración, usa `admin` como valor de `role`. La cuenta debe volver a iniciar sesión para obtener un token con el rol actualizado. Para revocar el acceso, usa `player`. Los endpoints verifican el rol vigente en PostgreSQL en cada solicitud.

## Leer los resultados

- **Resultado de la casa.** El histórico muestra el neto acumulado desde medianoche por hora de Caracas y queda plano durante las horas sin liquidaciones. Junto a la línea, el balance resume el neto, lo apostado, los premios y las apuestas liquidadas. Debajo, las columnas por juego muestran las ganancias por encima del cero y las pérdidas por debajo. Las columnas y la línea se animan al cargar si el navegador permite el movimiento. La tabla conserva los importes exactos y el número de apuestas por juego. Cada apuesta entra en el informe a la hora de su liquidación.
- **Movimientos del día.** Muestra el débito de cada apuesta, los premios y los depósitos simulados en la fecha de su propio movimiento. Un cargo adicional de Blackjack figura como otro movimiento de la misma apuesta. Los depósitos se excluyen del resultado de juego.
- **Monitoreo actual.** Cuenta las apuestas aceptadas en los últimos cinco minutos y las rondas compartidas cerradas o resueltas que esperan liquidación. Los indicadores cubren todos los juegos y se actualizan cada 45 segundos junto con las listas, que muestran hasta 50 registros cada una. Una ronda compartida se marca atrasada cuando excede en 10 segundos su próximo plazo calculado según el estado. Las partidas individuales tienen su propio plazo de inactividad y aparecen aparte. Abre la referencia de una ronda para ver su estado y sus apuestas. Para diagnosticar un atraso del worker, consulta los logs en CloudWatch usando la referencia de la ronda.

## Reintentar la liquidación de una ronda

Si el worker se detuvo a mitad de una liquidación, el detalle de la ronda muestra **Reintentar liquidación**. El botón aparece en rondas de Carreras, Guacharasaurio o Despegue que ya están **Resueltas** y **Atrasadas**. Antes de usarlo, revisa en CloudWatch si el worker sigue activo: si se recupera, termina la ronda sin intervención.

1. Escribe el motivo del reintento, de 5 a 500 caracteres. Por ejemplo: «El worker se reinició durante la liquidación».
2. Pulsa **Reintentar liquidación**. Cada intento procesa un lote de apuestas pendientes, con el mismo tamaño de lote que usa el worker.
3. Lee el resultado:
   - **Lote liquidado:** se pagó un lote y quedan apuestas pendientes. Repite el reintento para continuar.
   - **Ronda liquidada:** se pagó el último lote y la ronda quedó en estado **Liquidada**.
   - **Ya estaba liquidada:** el worker u otra persona terminó antes. No se hizo ningún pago.
   - **En proceso por otra ejecución:** el worker está liquidando la ronda en ese momento. Espera unos segundos y recarga el detalle.

Cada intento usa el mismo código del worker: las mismas reglas de pago de cada juego, la misma clave de pago por apuesta y los movimientos de Wallet/Ledger. Por eso un premio se acredita una sola vez aunque el worker y una o varias personas liquiden la misma ronda a la vez. La API comprueba la elegibilidad con el reloj de PostgreSQL. Una ronda sin resultado, o todavía dentro de su plazo normal más los 10 segundos de margen, se rechaza con `409` sin mover saldos. Ese rechazo no se registra, porque no toca la ronda.

La tabla **Intervenciones manuales** del detalle muestra los 50 intentos más recientes, con fecha, responsable, motivo, resultado, apuestas liquidadas y apuestas pendientes después del intento. Los registros se guardan en `settlement_interventions`, en la misma transacción que el lote. PostgreSQL rechaza cualquier cambio o borrado de esas filas.

El reintento solo aplica las reglas de pago del juego sobre el resultado guardado. Un reembolso excepcional, un ajuste de saldo o un cambio de resultado no se hacen desde el panel: escala el caso a una persona con rol `admin` mediante el procedimiento interno.

Para probar el panel en desarrollo, configura `VITE_API_URL` para conectar la SPA al backend local y ejecuta las migraciones. La API en memoria del frontend solo admite cuentas de jugador.
