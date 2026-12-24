import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Select from '../../frontend/src/components/Select';

describe('component test setup', () => {
  it('shows the selected label and opens the options', async () => {
    const user = userEvent.setup(); // our pretend user

    // put the dropdown on the fake page
    render(
      <Select
        label="Fruit"
        value="apple"
        onChange={() => {}} // required, but unused here
        options={[
          { value: 'apple', label: 'Apple' },
          { value: 'banana', label: 'Banana' },
        ]}
      />,
    );

    // find the button by its accessible name
    const trigger = screen.getByRole('button', { name: 'Fruit' });
    expect(trigger).toHaveTextContent('Apple');

    await user.click(trigger); // wait for the click to finish

    expect(screen.getByRole('option', { name: 'Apple' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Banana' })).toBeInTheDocument();
  });
});