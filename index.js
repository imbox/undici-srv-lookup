'use strict'
const { Resolver } = require('node:dns/promises')
const { performance } = require('node:perf_hooks')
const { callbackify } = require('node:util')

module.exports = function createSrvLookup ({
  resolver = new Resolver(),
  logger = null,
  dedupe = false
} = {}) {
  const resolve = async (url, opts) => {
    let start
    if (logger) {
      start = performance.now()
    }

    const srvs = await resolver.resolveSrv(url.hostname)
    if (srvs.length === 0) {
      logger?.debug('%s resolved no srvs', url.hostname)
      return []
    }

    const addresses = []
    const errors = []
    await Promise.all(
      srvs.map(async (srv) => {
        try {
          const records = await resolver.resolve4(srv.name, { ttl: true })
          for (const record of records) {
            const ttl = typeof record.ttl === 'number'
              ? Math.max(500, record.ttl * 1_000) // patch received ttl = 0
              : opts.maxTTL

            addresses.push({
              address: record.address,
              family: 4,
              port: srv.port,
              ttl,
            })
          }
        } catch (err) {
          if (err.code !== 'ENODATA') {
            errors.push(err)
          }
        }
      })
    )

    // undici removes expired addresses one by one and only does a new lookup when
    // all are gone. With different ttls the last ones would get all the traffic.
    const ttl = Math.min(...addresses.map(address => address.ttl))
    for (const address of addresses) {
      address.ttl = ttl
    }

    if (logger) {
      const duration = performance.now() - start
      logger.debug(
        `${url.hostname} resolved (${duration.toFixed(3)} ms) srvs %o\naddresses: %o`,
        srvs,
        addresses
      )
    }

    if (addresses.length === 0 && errors.length > 0) {
      throw new AggregateError(errors, `Failed to resolve all SRV targets of ${url.hostname}`)
    }

    for (const err of errors) {
      logger?.warn(err, 'Failed to resolve an SRV target of %s', url.hostname)
    }

    return addresses
  }

  const pending = new Map()
  const resolveOnce = (url, opts) => {
    let promise = pending.get(url.origin)
    if (!promise) {
      promise = resolve(url, opts).finally(() => pending.delete(url.origin))
      pending.set(url.origin, promise)
    }
    return promise
  }

  const lookup = dedupe ? resolveOnce : resolve
  let offset = 0

  return callbackify(async (url, opts) => {
    const addresses = await lookup(url, opts)
    // undici picks the first address after each lookup, so without rotation
    // all requests waiting for a lookup would go to the same target
    const start = offset++ % addresses.length
    return [...addresses.slice(start), ...addresses.slice(0, start)]
  })
}
