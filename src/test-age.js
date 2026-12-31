import {screen,fireEvent} from '@testing-library/react';
/* A new athlete is asked their age before anything else. The tests that start from nothing answer it here. */
export async function answerAge(age=30){fireEvent.change(await screen.findByLabelText('Your age'),{target:{value:String(age)}});fireEvent.click(screen.getByRole('button',{name:'CONTINUE'}));}
