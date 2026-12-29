# Wallet

GraphQL API for retrieving user accounts, balances and available funds.

## Getting started

```sh
make up
make down
```

Or use Docker Compose directly:

```sh
docker compose up --build
```

To run in the background:

```sh
docker compose up --build -d
```

GraphQL endpoint: http://localhost:3000/graphql

- Two application replicas run behind Nginx.
- Database migrations are applied automatically before application startup.
- Both replicas reload changes in `src/`.
- See `prisma/schema.prisma` for the database models.
- For local development, optionally run `npm ci` with Node.js 24.
- `make down` stops the services and preserves the database volume.

## Balance calculation

- Completed incoming transactions increase the balance.
- Completed outgoing transactions decrease the balance.
- Active outgoing holds reduce the available amount.
- Failed transactions do not affect the balance.
- Incoming holds do not increase available funds.
- A hold is considered closed when it has a completed or failed child transaction.
  A partial capture releases the remaining reserved amount.

Amounts are calculated in integer minor units to avoid floating-point
accumulation errors and converted back before returning the result.

The query uses a Repeatable Read transaction to provide a consistent
database snapshot. Both application replicas use the same PostgreSQL
database without local balance caching.

User names are matched exactly and are case-sensitive.
The query returns null when the user does not exist.

## GraphQL queries and results

### Alice

```graphql
query {
  user(name: "Alice") {
    name
    accounts {
      id
      currency
      balance
      available
    }
  }
}
```

Response:

```json
{
  "data": {
    "user": {
      "name": "Alice",
      "accounts": [
        {
          "id": 101,
          "currency": "USD",
          "balance": 5723.68,
          "available": 5423.68
        },
        {
          "id": 102,
          "currency": "USD",
          "balance": 501.23,
          "available": 301.23
        },
        {
          "id": 103,
          "currency": "EUR",
          "balance": 972.62,
          "available": 972.62
        },
        {
          "id": 104,
          "currency": "GBP",
          "balance": 0,
          "available": 0
        }
      ]
    }
  }
}
```

### Bob

```graphql
query {
  user(name: "Bob") {
    name
    accounts {
      id
      currency
      balance
      available
    }
  }
}
```

Response:

```json
{
  "data": {
    "user": {
      "name": "Bob",
      "accounts": [
        {
          "id": 201,
          "currency": "USD",
          "balance": 620.57,
          "available": 560.57
        },
        {
          "id": 202,
          "currency": "EUR",
          "balance": 309.4,
          "available": 309.4
        },
        {
          "id": 203,
          "currency": "EUR",
          "balance": 150,
          "available": 116.67
        }
      ]
    }
  }
}
```

### Charlie

```graphql
query {
  user(name: "Charlie") {
    name
    accounts {
      id
      currency
      balance
      available
    }
  }
}
```

Response:

```json
{
  "data": {
    "user": {
      "name": "Charlie",
      "accounts": [
        {
          "id": 301,
          "currency": "USD",
          "balance": 1047.23,
          "available": 1047.23
        },
        {
          "id": 302,
          "currency": "GBP",
          "balance": 0,
          "available": 0
        }
      ]
    }
  }
}
```

## Verification

The following checks were performed:

- TypeScript compilation.
- ESLint and Prettier checks.
- Two healthy application replicas.
- Successful queries for Alice, Bob and Charlie.
- Case-sensitive user lookup (`alice`).
- Exact user name matching (`Alice Jr`).
- User without accounts (`Dave`).
- Non-existent user (`Unknown`).
- Accounts without transactions.