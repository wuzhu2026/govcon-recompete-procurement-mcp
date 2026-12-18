import { Actor } from 'apify';
import { pathToFileURL } from 'node:url';
import { runPipeline } from './pipeline.ts';
import type { ActorInput, ProcurementOpportunity } from './types.ts';

type Summary = Awaited<ReturnType<typeof runPipeline>>['summary'];
export async function publishResults(
  { opportunities, summary }: { opportunities: ProcurementOpportunity[]; summary: Summary },
  actor: {
    pushData: (item: ProcurementOpportunity, event: string) => Promise<unknown>;
    setValue: (key: string, value: Summary) => Promise<unknown>;
  } = Actor,
) {
  for (const item of opportunities) await actor.pushData(item, 'procurement-opportunity');
  await actor.setValue('OUTPUT', summary);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await Actor.init();
  try {
    const input = await Actor.getInput<ActorInput>();
    await publishResults(await runPipeline(input ?? {}));
    await Actor.exit();
  } catch (error) {
    await Actor.fail({ statusMessage: String(error) });
  }
}
