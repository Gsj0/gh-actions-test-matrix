### Round-robin over file order

| shard | files | duration |
| --- | --- | --- |
| 1 | test/areas/auth.test.mjs<br>test/areas/inventory.test.mjs | 232 ms |
| 2 | test/areas/cart.test.mjs<br>test/areas/notifications.test.mjs | 278 ms |
| 3 | test/areas/checkout.test.mjs<br>test/areas/search.test.mjs | 252 ms |

Spread (slowest / fastest): **1.20x**

### Planned from measured durations

| shard | files | duration |
| --- | --- | --- |
| 1 | test/areas/cart.test.mjs<br>test/areas/search.test.mjs | 271 ms |
| 2 | test/areas/checkout.test.mjs<br>test/areas/notifications.test.mjs | 259 ms |
| 3 | test/areas/auth.test.mjs<br>test/areas/inventory.test.mjs | 232 ms |

Spread (slowest / fastest): **1.17x**
