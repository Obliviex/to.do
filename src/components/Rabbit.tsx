import './Rabbit.css';

// Only in the Mac app. Runs along the bottom of the window now and then. Clicks go through it.
export function Rabbit() {
  return (
    <div className="rabbit-track" aria-hidden="true">
      <div className="rabbit">
        <svg viewBox="0 0 120 92" width="84" height="64">
          <g className="rabbit-body">
            <g className="far">
              <rect className="leg back" x="33" y="58" width="11" height="26" rx="5.5" />
              <rect className="leg front" x="72" y="58" width="9" height="25" rx="4.5" />
            </g>
            <circle cx="17" cy="48" r="10" fill="#fff8ee" />
            <ellipse cx="50" cy="52" rx="34" ry="22" fill="#c99b74" />
            <ellipse cx="54" cy="63" rx="24" ry="10" fill="#fff8ee" />
            <g className="ears">
              <path d="M82 27C70 20 56 8 55 3c6-4 23 6 33 20z" fill="#b78761" />
              <path d="M88 25C80 14 72 1 75-4c7-2 18 12 21 27z" fill="#c99b74" />
              <path d="M89 20C84 12 78 4 79 1c4 0 10 9 13 18z" fill="#f3b5b0" />
            </g>
            <circle cx="91" cy="38" r="18" fill="#c99b74" />
            <ellipse cx="102" cy="45" rx="9" ry="7" fill="#fff8ee" />
            <circle cx="96" cy="34" r="3.4" fill="#2d2621" />
            <circle cx="97.2" cy="32.8" r="1.1" fill="#fff" />
            <circle cx="89" cy="44" r="4" fill="#f3b5b0" opacity=".75" />
            <ellipse cx="109" cy="41" rx="2.8" ry="2.1" fill="#e58f8b" />
            <g className="near">
              <ellipse cx="34" cy="58" rx="15" ry="14" fill="#c99b74" />
              <rect className="leg back" x="27" y="59" width="12" height="27" rx="6" />
              <rect className="leg front" x="66" y="59" width="10" height="26" rx="5" />
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
}
