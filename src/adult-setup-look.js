// Adult first-time setup only; visible selection does not depend on colour alone.
export const ADULT_SETUP_SELECTION=`
.adult-setup-selection button[aria-pressed], [data-adult-guided-setup] button[aria-pressed] {transition:transform .12s ease,filter .12s ease!important;}
.adult-setup-selection button[aria-pressed="true"], [data-adult-guided-setup] button[aria-pressed="true"] {
 background:#9AC6D4!important;color:#0C0D10!important;border:2px solid #9AC6D4!important;
 box-shadow:inset 0 0 0 1px #0C0D10!important;font-weight:800!important;
}
.adult-setup-selection button[aria-pressed="true"] span, [data-adult-guided-setup] button[aria-pressed="true"] span {
 color:#0C0D10!important;
}
.adult-setup-selection button[aria-pressed="true"]::after, [data-adult-guided-setup] button[aria-pressed="true"]::after {
 content:"";display:inline-block;width:.42em;height:.72em;border:solid #0C0D10;border-width:0 3px 3px 0;transform:rotate(45deg);margin-inline-start:.5em;flex-shrink:0;
}
.adult-setup-selection input[type="checkbox"], [data-adult-guided-setup] input[type="checkbox"] {accent-color:#9AC6D4;min-width:22px;min-height:22px;flex-shrink:0;}
.adult-setup-selection button:focus-visible, [data-adult-guided-setup] button:focus-visible {outline:3px solid #9AC6D4;outline-offset:3px;}
`;
