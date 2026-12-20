import { ResumeDownloadPack } from '../components/ResumeDownloadPack';
import { SeoHead } from '../components/SeoHead';
import { SocialPopoverRow } from '../components/SocialPopoverRow';
import { usePortfolio } from '../context/PortfolioContext';

export function ContactPage() {
  const { profile } = usePortfolio();
  return (
    <div className="paper-grain">
      <SeoHead
        title={`Contact — ${profile.firstName} ${profile.lastName}`}
        description="Get in touch for AI/ML internships, project collaborations, or campus community events."
      />

      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-10 py-14 lg:py-20 space-y-14">
        <div className="space-y-5 max-w-3xl">
          <p className="micro-label text-[var(--red)]">
            Contact <span className="text-[var(--muted)]">/</span> Let’s talk
          </p>
          <h1 className="font-display text-[clamp(2.8rem,7vw,6rem)] uppercase tracking-[-0.04em] leading-[0.9] text-[var(--ink)]">
            Available for
            <br />
            <span className="text-[var(--red)]">meaningful builds.</span>
          </h1>
          <span className="red-rule" />
          <p className="text-base sm:text-lg text-[var(--muted)] leading-relaxed">
            Use the form right below to send a note directly to my inbox, copy my email, or hover any social icon for quick previews.
          </p>
          <div className="pt-2">
            <SocialPopoverRow />
          </div>
        </div>

        <ResumeDownloadPack />
      </div>
    </div>
  );
}
