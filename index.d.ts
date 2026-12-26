import { Resolver } from 'node:dns/promises'
import { interceptors } from 'undici'

declare function createSrvLookup (
  opts?: createSrvLookup.Options
): interceptors.DNSInterceptorOpts['lookup']

declare namespace createSrvLookup {
  interface Options {
    resolver?: Resolver
    logger?: Logger
    dedupe?: boolean
  }

  /** Called like a pino logger */
  interface Logger {
    debug (message: string, ...args: unknown[]): void
    warn (err: unknown, message: string, ...args: unknown[]): void
  }
}

export = createSrvLookup
