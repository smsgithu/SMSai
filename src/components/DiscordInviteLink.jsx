import { DISCORD_INVITE_URL } from '../../shared/product.js';

const className = 'inline-flex max-w-full shrink-0 items-center rounded-full px-4 py-2 text-sm font-semibold leading-none text-[#0B0B0B] no-underline whitespace-nowrap shadow-[0_6px_18px_rgba(0,0,0,0.4)] hover:shadow-[0_8px_20px_rgba(153,69,255,0.35)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#9945FF]';

const style = {
  backgroundColor: '#9945FF',
  backgroundImage: 'linear-gradient(135deg, #9945FF 0%, #14F195 100%)',
  minHeight: '44px',
};

export default function DiscordInviteLink() {
  return (
    <a
      href={DISCORD_INVITE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      style={style}
    >
      Join our Discord
    </a>
  );
}
