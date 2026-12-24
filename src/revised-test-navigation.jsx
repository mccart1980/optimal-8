/* Shared navigation for the real, redesigned app. Tests which are about the
 * readiness questionnaire itself deliberately drive it without this helper. */
import { fireEvent, within } from "@testing-library/react";
export function openExerciseRow(row) {
  if (!row) throw new Error("Exercise row not found");
  const desiredPage = row.closest("[data-page]")?.getAttribute("data-page");
  const dayHome = document.querySelector('[data-testid="day-home"]');
  const page = row.closest("[data-page]");
  if (page?.hidden && dayHome && !dayHome.hidden) {
    const tile = within(dayHome).queryByRole("button", {name: "Open " + desiredPage[0] + desiredPage.slice(1).toLowerCase(), exact:true});
    if (tile) fireEvent.click(tile);
  }
  fireEvent.click(row.querySelectorAll("button")[1]);
  const readiness = document.querySelector('[data-testid="gym-inline-check"]');
  if (readiness) {
    const allNo = within(readiness).getByTestId("readiness-all-no");
    fireEvent.click(allNo);
    fireEvent.click(within(document.querySelector('[data-page="GYM"]')).getByRole("button", {name:"CONTINUE TO WORKOUT",exact:true}));
  }
}
export function visibleTabs() {
  const nav=document.querySelector('nav[aria-label="Tabs"]');
  if(nav?.hidden){
    const back=document.querySelector('[data-testid="action-bar"] [aria-label="Back to the page"]');
    if(back)fireEvent.click(back);
  }
  return document.querySelector('nav[aria-label="Tabs"]');
}
export function openSettingsSection(id){
  const back=document.querySelector('[data-testid="all-settings"]');
  if(back)fireEvent.click(back);
  const section=document.querySelector('[data-settings-category="'+id+'"]');
  if(!section)throw new Error("Settings section not found: "+id);
  fireEvent.click(section);
}
export function openWholeDay(){
  if(document.querySelector('[data-testid="whole-day"]'))return;
  const back=document.querySelector('[data-testid="action-bar"] [aria-label="Back to the page"]');
  if(back)fireEvent.click(back);
  else {
    const whole=within(document.body).queryByRole("button",{name:"WHOLE DAY"});
    if(whole)fireEvent.click(whole);
  }
}
export function setButton(card,n,undo=false){
  const modern=card.querySelector('[data-set-log="'+n+'"]');
  if(modern){
    if(undo && !modern.getAttribute("aria-label").startsWith("Undo set ")) throw new Error("Set is not logged");
    return modern;
  }
  return within(card).getByRole("button",{name:(undo?"Undo set ":"Set ")+n,exact:true});
}

/* Check the actual revised previous-training panel and its per-set history. */
export function checkPrevious(card,weight,reps,date){
  const context=within(card).getByTestId("workout-context");
  const value=within(context).getByTestId("workout-previous");
  if(value.textContent.trim()!==weight)throw new Error("Previous weight: "+value.textContent+", expected "+weight);
  if(!context.textContent.includes(date))throw new Error("Missing previous date: "+date);
  const detail=card.querySelectorAll("details");
  const history=[...detail].find(e=>e.querySelector("summary")?.textContent==="Exercise history");
  if(!history)throw new Error("Missing exercise history");
  if(!history.open)fireEvent.click(history.querySelector("summary"));
  for(const [i,r] of reps.entries())if(!history.textContent.includes("Set "+(i+1)+": "+weight+" × "+r))throw new Error("Previous set "+(i+1)+" missing: "+history.textContent);
  return context;
}
