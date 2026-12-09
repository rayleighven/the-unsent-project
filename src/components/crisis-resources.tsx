import { crisisResources, verifiedCrisisResources } from "@/config/crisis-resources";
import { AlertIcon } from "@/components/icons";

/**
 * Supportive message + verified crisis resources. Shown after a submission that
 * trips the self-harm indicators. Unverified placeholder entries in
 * `src/config/crisis-resources.ts` are filtered out on purpose.
 */
export function CrisisResources() {
  return (
    <section
      aria-labelledby="crisis-heading"
      className="notice notice-warn space-y-3"
    >
      <div className="flex items-start gap-2">
        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <h2 id="crisis-heading" className="font-serif text-lg text-ink">
          {crisisResources.heading}
        </h2>
      </div>

      <p className="text-ink-soft">{crisisResources.message}</p>

      {verifiedCrisisResources.length > 0 ? (
        <ul className="space-y-2">
          {verifiedCrisisResources.map((resource) => (
            <li key={`${resource.region}-${resource.name}`} className="text-sm">
              <span className="font-medium text-ink">{resource.name}</span>
              <span className="text-ink-soft"> · {resource.region}</span>
              {resource.url ? (
                <a
                  href={resource.url}
                  className="link-underline ml-1"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {resource.contact}
                </a>
              ) : (
                <span className="ml-1 text-ink-soft">{resource.contact}</span>
              )}
              {resource.availability ? (
                <span className="block text-xs text-ink-soft">{resource.availability}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
