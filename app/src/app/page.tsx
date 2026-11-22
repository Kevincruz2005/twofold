import { PledgeList } from "@/components/PledgeList";

export default function Home() {
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10">
      <section>
        <h1 className="text-3xl font-semibold">Twofold</h1>
        <p className="mt-2 text-lg">Promise to match every gift, and it keeps itself.</p>
      </section>
      <section aria-labelledby="pledges-heading">
        <h2 id="pledges-heading" className="mb-3 text-xl font-semibold">
          Pledges
        </h2>
        <PledgeList />
      </section>
    </main>
  );
}
