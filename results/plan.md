### Round-robin over file order

| shard | files | duration |
| --- | --- | --- |
| 1 | test/areas/auth.test.mjs<br>test/areas/checkout.test.mjs<br>test/areas/notifications.test.mjs | 365 ms |
| 2 | test/areas/cart.test.mjs<br>test/areas/inventory.test.mjs<br>test/areas/search.test.mjs | 397 ms |

Spread (slowest / fastest): **1.09x**

### Planned from measured durations

| shard | files | duration |
| --- | --- | --- |
| 1 | test/areas/auth.test.mjs<br>test/areas/cart.test.mjs<br>test/areas/notifications.test.mjs | 384 ms |
| 2 | test/areas/checkout.test.mjs<br>test/areas/inventory.test.mjs<br>test/areas/search.test.mjs | 378 ms |

Spread (slowest / fastest): **1.02x**
