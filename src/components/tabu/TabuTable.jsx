import useCoffee from '../../hooks/useCoffee';
import CoffeeTable from '../cafe/CoffeeTable';
import SelfEvaluation from '../cafe/SelfEvaluation';
import TabuGame from './TabuGame';

// The game at its café table. `activityId` is the conversation it was assigned as, which
// is when the rubric is part of it.
export default function TabuTable({ setId, section, course, activityId }) {
  const coffee = useCoffee(activityId || `${setId}_${section}`);
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <TabuGame key={`${setId}_${section}`} setId={setId} section={section} course={course} onWord={coffee.refill} />
        {activityId && <SelfEvaluation key={activityId} activityId={activityId} />}
      </div>
      <div className="xl:sticky xl:top-4">
        <CoffeeTable coffee={coffee} level={coffee.level} again="otra palabra" />
      </div>
    </div>
  );
}
