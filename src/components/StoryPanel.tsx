import { Check, Plus } from 'lucide-react';
import type { RecommendedAction, StoryData } from '../types';

interface StoryPanelProps {
  story: StoryData;
  isSignedIn: boolean;
  trackedTitles: Set<string>;
  onTrackAction: (action: RecommendedAction) => void;
}

export function StoryPanel({
  story,
  isSignedIn,
  trackedTitles,
  onTrackAction,
}: StoryPanelProps) {
  return (
    <section id="story" aria-labelledby="story-heading" className="scroll-mt-24">
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-4">
        <h2 id="story-heading" className="text-lg font-bold text-[#0F172A] tracking-tight">
          Executive Story Desk
        </h2>
        <p className="text-xs text-[#64748B]">
          Rule-based narrative synchronized with your active filters · Headline, Context, Insight, Action
        </p>
      </div>

      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl overflow-hidden">
        {/* Headline & Context */}
        <div className="p-6 sm:p-8 bg-[#F8FAFC] border-b border-[#E2E8F0]">
          <div className="text-xs font-semibold text-[#1D4ED8] tracking-wide mb-2">
            Headline Finding
          </div>
          <p className="text-lg sm:text-xl font-bold text-[#0F172A] leading-snug max-w-4xl">
            {story.headline}
          </p>

          <div className="mt-5 pt-5 border-t border-[#E2E8F0]">
            <div className="text-xs font-semibold text-[#475569] tracking-wide mb-1.5">
              Context
            </div>
            <p className="text-sm sm:text-[15px] text-[#334155] leading-relaxed max-w-4xl">
              {story.context}
            </p>
          </div>
        </div>

        {/* Insights */}
        <div className="p-6 sm:p-8 border-b border-[#E2E8F0]">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-4">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Top 3 Patterns in Current Selection
            </h3>
            <span className="text-xs text-[#64748B]">
              Statistical associations observed in aggregate cohorts
            </span>
          </div>

          <ol className="space-y-4">
            {story.insights.map((insight, index) => (
              <li
                key={index}
                className="flex items-start gap-3.5 text-sm sm:text-[15px] text-[#1E293B] leading-relaxed"
              >
                <span className="font-mono tabular-nums text-xs font-semibold text-[#B93815] pt-1 shrink-0">
                  0{index + 1}.
                </span>
                <span>{insight}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Recommended Actions */}
        <div className="p-6 sm:p-8 border-b border-[#E2E8F0]">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-5">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Recommended Actions (Prioritized)
            </h3>
            <span className="text-xs text-[#64748B]">
              Team- and policy-level interventions · Never for decisions about any individual
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {story.actions.map((action) => {
              const isTracked = trackedTitles.has(action.title);
              return (
                <div
                  key={action.priority}
                  className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="font-mono tabular-nums text-xs font-semibold text-[#1D4ED8] mb-1.5">
                      Priority 0{action.priority}
                    </div>
                    <h4 className="text-[15px] font-bold text-[#0F172A] leading-snug">
                      {action.title}
                    </h4>
                    <p className="text-sm text-[#475569] leading-relaxed mt-2">
                      {action.rationale}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <dl className="pt-3.5 border-t border-[#E2E8F0] space-y-2 text-xs">
                      <div className="flex flex-col">
                        <dt className="text-[#64748B] font-medium">Owner</dt>
                        <dd className="text-[#0F172A] font-semibold mt-0.5">{action.owner}</dd>
                      </div>
                      <div className="flex flex-col">
                        <dt className="text-[#64748B] font-medium">Timeline</dt>
                        <dd className="text-[#0F172A] font-medium mt-0.5">{action.timeline}</dd>
                      </div>
                      <div className="flex flex-col">
                        <dt className="text-[#64748B] font-medium">Success Metric</dt>
                        <dd className="text-[#1D4ED8] font-medium mt-0.5">{action.successMetric}</dd>
                      </div>
                    </dl>

                    <button
                      type="button"
                      disabled={isTracked}
                      onClick={() => onTrackAction(action)}
                      className={`w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                        isTracked
                          ? 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0] cursor-default'
                          : 'text-[#1D4ED8] bg-[#FFFFFF] border-[#CBD5E1] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] cursor-pointer'
                      }`}
                    >
                      {isTracked ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Tracked in workspace</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {isSignedIn ? 'Track action in workspace' : 'Sign in to track action'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* How Success Is Measured */}
        <div className="p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-4">
            <h3 className="text-sm font-bold text-[#0F172A]">
              How Success Is Measured (Monthly KPIs)
            </h3>
            <span className="text-xs text-[#64748B]">
              Three indicators to review at every monthly HR operating review
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {story.monthlyKpis.map((kpi, idx) => (
              <div
                key={kpi.name}
                className="border border-[#E2E8F0] rounded-lg p-4 bg-[#FFFFFF]"
              >
                <div className="text-xs font-mono tabular-nums text-[#64748B] mb-1">
                  KPI 0{idx + 1} · {kpi.cadence}
                </div>
                <div className="text-sm font-bold text-[#0F172A] leading-snug">{kpi.name}</div>
                <div className="text-xs text-[#475569] mt-2 leading-relaxed">{kpi.target}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
