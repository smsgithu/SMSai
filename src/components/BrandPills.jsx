// SMSai header pills stay the existing gradient: 135deg #9945FF to #14F195,
// 30px tall, #0B0B0B text. Same pill for every link. No card and no banner.
// The Skool mark is public/brand/logo-skool.png, the official file, shown unaltered.
// No GALI artwork: the repo has no official GALI asset, so MINE $ORE is text only.

const HOME_URL = 'https://solanamadesimple.com';
const SCHOOL_URL = 'https://www.skool.com/solana-school';
const GALI_URL = 'https://gali.lol';

const pillClassName = 'inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold leading-none text-[#0B0B0B] no-underline whitespace-nowrap shadow-[0_6px_18px_rgba(0,0,0,0.4)] hover:shadow-[0_8px_20px_rgba(153,69,255,0.35)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#9945FF]';

const pillStyle = {
  backgroundColor: '#9945FF',
  backgroundImage: 'linear-gradient(135deg, #9945FF 0%, #14F195 100%)',
  minHeight: '30px',
};

function BrandPill({ href, title, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
      className={pillClassName}
      style={pillStyle}
    >
      {children}
    </a>
  );
}

export function SolanaSchoolPill() {
  return (
    <BrandPill href={SCHOOL_URL} title="Join Solana School">
      <img src="/brand/logo-skool.png" alt="Skool" width="220" height="220" className="h-[18px] w-[18px] shrink-0" />
      Join Solana School ↗
    </BrandPill>
  );
}

export function MineOrePill() {
  return (
    <BrandPill href={GALI_URL} title="MINE $ORE">
      MINE $ORE
    </BrandPill>
  );
}

export function HomeBasePill() {
  return (
    <BrandPill href={HOME_URL} title="Home base">
      Solana Made Simple
    </BrandPill>
  );
}
