import { Link } from 'react-router-dom';
import { SEO } from '@/components/ui/SEO';

// From the oversized tee size spec ("Customer size guide (for the website)").
// Re-check against the supplier's pre-production sample before the shop opens.
const sizes = [
  { size: 'XS', chest: '80–86', womens: '6–8', mens: 'XS' },
  { size: 'S', chest: '86–92', womens: '10', mens: 'S' },
  { size: 'M', chest: '92–100', womens: '12–14', mens: 'M' },
  { size: 'L', chest: '100–108', womens: '16', mens: 'L' },
  { size: 'XL', chest: '108–116', womens: '18–20', mens: 'XL' },
  { size: 'XXL', chest: '116–124', womens: '22', mens: 'XXL' },
];

const headings = ['Size', 'Fits chest (body, cm)', "Women's AU dress size", "Men's AU size"];

export default function SizeGuide() {
  return (
    <>
      <SEO
        title="Size Guide"
        description="Find your fit in the KnurlWorks oversized tee. Unisex Australian sizing from XS to XXL."
        path="/size-guide"
      />

      <div className="container-wide py-12 md:py-16">
        <div className="mx-auto max-w-2xl">
          <p className="eyebrow mb-4">Find your fit</p>
          <h1 className="font-display text-balance text-5xl leading-[0.95] sm:text-6xl">Size Guide</h1>
          <p className="mt-6 text-base leading-relaxed text-muted">
            Our oversized tee, also known as your new pump cover, has a boxy, slightly cropped fit with a drop
            shoulder. It comes in unisex Australian sizing.
          </p>

          <table className="mt-10 w-full border-collapse text-left text-sm">
            <caption className="sr-only">Oversized tee sizes by body chest measurement and usual Australian size</caption>
            <thead>
              <tr className="border-b border-fg">
                {headings.map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className="px-2 py-3 align-bottom font-mono text-[0.65rem] font-semibold uppercase tracking-wider text-muted sm:text-xs"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sizes.map((row) => (
                <tr key={row.size} className="border-b border-line">
                  <th scope="row" className="px-2 py-3 font-mono font-semibold text-accent">
                    {row.size}
                  </th>
                  <td className="px-2 py-3 font-mono">{row.chest}</td>
                  <td className="px-2 py-3 font-mono">{row.womens}</td>
                  <td className="px-2 py-3 font-mono">{row.mens}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-10 flex flex-col gap-8 text-base leading-relaxed">
            <section>
              <h2 className="font-display text-2xl">Which size should I get?</h2>
              <p className="mt-4 text-muted">
                Take your usual size for a relaxed, boxy look. Size down for a closer fit.
              </p>
            </section>

            <section>
              <h2 className="font-display text-2xl">How to measure your chest</h2>
              <p className="mt-4 text-muted">
                Wrap a tape measure around the fullest part of your chest, keeping it level.
              </p>
            </section>

            <p className="border-t border-line pt-6 text-sm text-muted">
              Still not sure?{' '}
              <Link to="/contact" className="text-accent hover:underline">
                Contact us
              </Link>{' '}
              and we'll help you out.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
