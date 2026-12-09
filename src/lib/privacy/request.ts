import "server-only";
import { headers } from "next/headers";
import { getClientIp, hashIp, type IpHashPurpose } from "./ip";

/** Resolve the caller's IP from the current request and return only its hash. */
export async function getHashedClientIp(purpose: IpHashPurpose = "rate_limit"): Promise<string> {
  const requestHeaders = await headers();
  return hashIp(getClientIp(requestHeaders), { purpose });
}
