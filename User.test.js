/**
 * Component tests for the sample React User display.
 * This suite verifies rendered text supplied through component props.
 */

import {render, screen} from '@testing-library/react';
import User from './User';

// Verify the component renders the name passed through the name prop.
test('renders user name', () => {
    render(<User name="John Doe" />);
    const nameElement = screen.getByTextId('user-card-name');
    expect(nameElement).toHaveTextContent('John Doe');
});