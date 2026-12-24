// The look the sports games share: thick ink lines, paper cards and one orange button.
export const SPORT_CSS = `
.sport-choice { background: #fff; color: #2b1608; border: 3px solid #2b1608; border-radius: 12px; box-shadow: 0 3px 0 #2b1608; cursor: pointer; }
.sport-choice[aria-pressed=true] { background: #fde047; }
.sport-go { background: #f0553f; color: #fff; border: 3px solid #2b1608; border-radius: 14px; box-shadow: 0 4px 0 #2b1608; padding: 12px 20px; font-weight: 900; font-size: 1.125rem; cursor: pointer; }
.sport-choice:active, .sport-go:active { transform: translateY(2px); box-shadow: 0 1px 0 #2b1608; }
.sport :focus-visible { outline: 4px solid #0e7490; outline-offset: 2px; }
/* A tap leaves :hover behind, which would mark the next question's answer. */
@media (hover: hover) {
  .sport-choice:hover { background: #fde047; }
  .sport-go:hover { background: #d8432e; }
}
@media (prefers-reduced-motion: no-preference) {
  .sport-bar { transition: transform .2s linear; }
}
`;
