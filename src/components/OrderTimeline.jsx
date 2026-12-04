import { timelineSteps } from '../lib/timeline';

const when = (at) => new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

const OrderTimeline = ({ order }) => {
  if (order.status === 'Cancelled') {
    return <p className="mt-4 text-sm text-red-500">This order was cancelled.</p>;
  }
  return (
    <ol className="mt-5 grid grid-cols-4" aria-label="Order progress">
      {timelineSteps(order).map((step, i) => (
        <li key={step.status} aria-current={step.current ? 'step' : undefined} className="relative flex flex-col items-center text-center px-1">
          {i > 0 && <span className={`absolute top-3 right-1/2 w-full h-0.5 ${step.done ? 'bg-primary' : 'bg-gray-200'}`} />}
          <span className={`relative z-[1] w-6 h-6 rounded-full flex items-center justify-center text-xs border-2 ${step.done ? 'bg-primary border-primary text-white' : 'bg-white border-gray-300 text-gray-400'}`}>
            {step.done ? '✓' : i + 1}
          </span>
          <span className={`mt-1.5 text-xs md:text-sm ${step.done ? 'text-gray-800' : 'text-gray-400'}`}>{step.status}</span>
          {step.at && <span className="text-[11px] text-gray-400">{when(step.at)}</span>}
          {!step.done && <span className="sr-only">not yet</span>}
        </li>
      ))}
    </ol>
  );
};

export default OrderTimeline;
