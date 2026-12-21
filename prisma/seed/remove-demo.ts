/**
 * Removes all demo products in one command: `npm run db:remove-demo`.
 * Demo products that appear in orders are archived instead of deleted, so
 * order history stays intact.
 */
import { scriptClient } from "./client";

async function main() {
  const db = scriptClient();
  try {
    const demo = await db.product.findMany({ where: { isDemo: true }, select: { id: true, variants: { select: { id: true, _count: { select: { orderItems: true } } } } } });
    let deleted = 0;
    let archived = 0;
    for (const p of demo) {
      const used = p.variants.some((v) => v._count.orderItems > 0);
      if (used) {
        await db.product.update({ where: { id: p.id }, data: { status: "ARCHIVED" } });
        await db.variant.updateMany({ where: { productId: p.id }, data: { isActive: false } });
        archived++;
      } else {
        await db.$transaction([db.variant.deleteMany({ where: { productId: p.id } }), db.product.delete({ where: { id: p.id } })]);
        deleted++;
      }
    }
    console.log(`Demo products deleted: ${deleted}. Archived (referenced by orders): ${archived}.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
