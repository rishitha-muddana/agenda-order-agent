import type { Metadata } from 'next'
import { Footer, Header } from '@/components/header'
import { film } from '@/lib/film'
import { money, percent } from '@/lib/format'
import { kitchen, ovenMinutes, products, rules, suppliers } from '@/lib/shop'
export const metadata: Metadata = { title: 'How it decides' }

const loop = [
  ['Read', 'A message becomes three facts: what, how many and when. If one is missing, Agenda asks.'],
  ['Weigh', 'It costs out up to four ways to do the job against the oven, the shelf and the bank.'],
  ['Answer', 'It quotes the best option that keeps every rule. If money is over the limit, it stops and asks.'],
  ['Follow', 'It books, buys, bakes, hands over and chases payment, one step at a time.'],
  ['Repair', 'When something breaks, the next turn of the loop notices and looks for a fix.'],
]
export default function Method() {
  return (
    <>
      <Header film={!!film} />
      <main className="method">
        <div>
        <h1>The model reads. Arithmetic decides.</h1>
        <p className="lead">A language model can help Agenda understand a message. It never sees a cost, sets a price or spends money. Those come from the plain rules below, so every answer can be checked.</p>
        </div>
        <ol className="loop">
          {loop.map(([t, d]) => <li key={t}><b>{t}</b><p>{d}</p></li>)}
        </ol>
        <section>
          <h2>The owner’s rules</h2>
          <table>
            <tbody>
              <tr><th scope="row">Keep at least</th><td>{percent(rules.minMargin)} of the price, after ingredients, labor and extra costs</td></tr>
              <tr><th scope="row">Never let the bank fall below</th><td>{money(rules.cashFloor)} on any of the next ten days</td></tr>
              <tr><th scope="row">Spend without asking</th><td>Up to {money(rules.spendLimit)} an order. You can change this in the demo.</td></tr>
              <tr><th scope="row">Take as a deposit</th><td>{percent(rules.depositShare)} of the price</td></tr>
              <tr><th scope="row">Pay for labor</th><td>{money(rules.laborPerHour)} an hour</td></tr>
            </tbody>
          </table>
        </section>
        <section>
          <h2>How options are ranked</h2>
          <p>Options that break a rule are ruled out first. The rest are scored in dollars: what the bakery keeps, less what the change costs the customer.</p>
          <p className="formula">score = kept − {money(rules.perDayLate)} × days late − {money(rules.perPercentSmaller)} × percent smaller − {rules.priceRiseWeight} × price rise</p>
          <p>For 60 cupcakes on Saturday, moving to Sunday scores $102.28. Renting a second oven and charging for it scores −$17.22. Agenda offers Sunday. If the customer insists on Saturday, it makes one counter-offer for that day, then says no.</p>
        </section>
        <section>
          <h2>Marigold Bakery’s numbers</h2>
          <div className="scroll" tabIndex={0} role="group" aria-label="Product costs">
            <table>
              <thead><tr><th scope="col">Product</th><th scope="col">Price</th><th scope="col">Batch</th><th scope="col">Oven</th><th scope="col">Hands-on</th></tr></thead>
              <tbody>
                {Object.values(products).map((p) => <tr key={p.one}><th scope="row">{p.many[0].toUpperCase() + p.many.slice(1)}</th><td>{money(p.price)}</td><td>{p.batch}</td><td>{p.oven} min</td><td>{p.hands} min</td></tr>)}
              </tbody>
            </table>
          </div>
          <p>The oven runs {ovenMinutes / 60} hours a day. A shared kitchen costs {money(kitchen.fee)} for up to {kitchen.minutes / 60} hours. {suppliers.mill.name} delivers free the next day. {suppliers.grocer.name} delivers the same day for {money(suppliers.grocer.delivery)}, at {percent(suppliers.grocer.markup - 1)} higher prices.</p>
        </section>
        <section>
          <h2>What’s real and what isn’t</h2>
          <p>The decisions, the forecast, the loop, the rewind and the two-device mode all run for real. The bakery, its suppliers, its bank balance and every payment are made up. Agenda isn’t connected to a bank, a card processor or a messaging app.</p>
        </section>
      </main>
      <Footer />
    </>
  )
}
