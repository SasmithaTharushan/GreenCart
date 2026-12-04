export const ORDER_STEPS = ['Order Placed', 'Packing', 'Out for delivery', 'Delivered'];

// One entry per step: whether the order has reached it, and when (if recorded).
// Orders created before history was recorded only have a date for the first step.
export function timelineSteps(order) {
  const reached = ORDER_STEPS.indexOf(order.status);
  return ORDER_STEPS.map((status, i) => {
    const entry = [...(order.statusHistory || [])].reverse().find((h) => h.status === status);
    const done = i <= reached;
    const at = done ? entry?.at || (i === 0 ? order.createdAt : null) : null;
    return { status, done, current: i === reached, at };
  });
}
