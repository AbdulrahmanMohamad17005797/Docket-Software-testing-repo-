import { PRIORITIES } from '../../domain/stages';

/** The Low / Medium / High picker, shared by the quick-add form and the edit form (DRY). */
export default function PriorityInput({ name, value, onChange }) {
  return (
    <fieldset className="priority-input">
      <legend className="field__label">Priority</legend>
      <div className="seg">
        {PRIORITIES.map((priority) => (
          <label key={priority.value} className="seg__opt">
            <input type="radio" name={name} value={priority.value} checked={value === priority.value} onChange={onChange} />
            <span>{priority.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
