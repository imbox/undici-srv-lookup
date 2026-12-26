# @imbox/undici-srv-lookup

Lookup function which can be used with Undici's DNS interceptor to resolve ip
adresses via SRV records.

## Usage

```javascript
const { Agent, interceptors } = require('undici')
const createSrvLookup = require('@imbox/undici-srv-lookup')
const client = new Agent().compose([
  interceptors.dns({
    dualStack: false, // currently only supports ipv4
    affinity: 4, // currently only supports ipv4
    lookup: createSrvLookup()
  })
])
```

## Options

- `resolver`: resolver from `node:dns/promises`. Default: a new `Resolver`.
- `logger`: pino logger. Lookups are logged as `debug` and SRV targets that fail
  to resolve as `warn`.
- `dedupe`: share one lookup between concurrent requests to the same origin.
  Default: `false`.

All addresses get the lowest TTL among them, so that they are renewed together.
The priority and weight of SRV records are ignored.
