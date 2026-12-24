import React, {useState} from "react";
import {render,screen,fireEvent,within,cleanup} from "@testing-library/react";
import {describe,it,expect,afterEach} from "vitest";
import {CheckTaps} from "./today.jsx";
const qs=["Pulse high?","Sore?","Slept badly?","Pain?","Ill?"];
function Harness({auto={}}){
  const [a,setA]=useState([]);
  return <><CheckTaps compact qs={qs} answers={a} setAnswers={setA} auto={auto}/><output data-testid="answers">{JSON.stringify(a)}</output></>;
}
afterEach(cleanup);
describe("Revision 10 readiness",()=>{
  it("does not answer on behalf of an athlete; confirms all five only on an explicit tap",()=>{
    render(<Harness/>);
    expect(screen.getByTestId("answers")).toHaveTextContent("[]");
    expect(screen.getByRole("list").querySelectorAll("li")).toHaveLength(5);
    fireEvent.click(screen.getByTestId("readiness-all-no"));
    expect(JSON.parse(screen.getByTestId("answers").textContent)).toEqual(["n","n","n","n","n"]);
  });
  it("a recorded warning disables the all-clear and the auto answer cannot be overwritten",()=>{
    render(<Harness auto={{0:{a:"y",line:"Pulse above baseline"}}}/>);
    expect(screen.queryByTestId("readiness-all-no")).toBeNull();
    const row=document.querySelector('[data-check-q="0"]');
    expect(row).toHaveAttribute("data-auto","y");
    expect(within(row).queryByRole("button",{name:"NO"})).toBeNull();
    expect(within(row).getByTestId("check-auto")).toHaveTextContent("YES");
  });
});
