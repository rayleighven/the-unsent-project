import { describe, expect, it } from "vitest";
import {
  crisisResources,
  verifiedCrisisResources,
  type CrisisResource,
} from "@/config/crisis-resources";

describe("crisis resources config", () => {
  it("exposes only verified resources to visitors", () => {
    for (const resource of verifiedCrisisResources) {
      expect(resource.verified).toBe(true);
    }
    expect(verifiedCrisisResources.length).toBeGreaterThan(0);
  });

  it("never renders a placeholder contact", () => {
    for (const resource of verifiedCrisisResources as CrisisResource[]) {
      expect(resource.contact).not.toMatch(/placeholder|todo|verify/i);
    }
  });

  it("keeps unverified hotline placeholders clearly marked", () => {
    const pending = crisisResources.resources.filter((resource) => !resource.verified);
    expect(pending.length).toBeGreaterThan(0);
    for (const resource of pending) {
      expect(resource.contact).toMatch(/placeholder/i);
    }
  });

  it("gives every resource a region and a name", () => {
    for (const resource of crisisResources.resources) {
      expect(resource.region.length).toBeGreaterThan(0);
      expect(resource.name.length).toBeGreaterThan(0);
    }
  });
});
