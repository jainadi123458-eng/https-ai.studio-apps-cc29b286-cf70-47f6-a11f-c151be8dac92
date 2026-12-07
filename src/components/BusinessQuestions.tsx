import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { BusinessQuestionItem } from '../types';

interface BusinessQuestionsProps {
  questions: BusinessQuestionItem[];
}

export function BusinessQuestions({ questions }: BusinessQuestionsProps) {
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set(['q1']));

  const toggleItem = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allExpanded = questions.every((q) => openIds.has(q.id));

  const handleToggleAll = () => {
    if (allExpanded) {
      setOpenIds(new Set());
    } else {
      setOpenIds(new Set(questions.map((q) => q.id)));
    }
  };

  return (
    <section id="questions" aria-labelledby="questions-heading" className="scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 id="questions-heading" className="text-lg font-bold text-[#0F172A] tracking-tight">
            Business Questions Answered
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Five executive questions updated automatically for your current filter selection
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleAll}
          className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 text-xs font-semibold text-[#1D4ED8] bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
        >
          {allExpanded ? 'Collapse all' : 'Expand all'}
        </button>
      </div>

      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0] overflow-hidden">
        {questions.map((item) => {
          const isOpen = openIds.has(item.id);
          return (
            <div key={item.id}>
              <button
                type="button"
                onClick={() => toggleItem(item.id)}
                aria-expanded={isOpen}
                aria-controls={`answer-${item.id}`}
                className="w-full min-h-[56px] px-5 py-4 flex items-start justify-between gap-4 text-left hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1D4ED8] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs font-semibold text-[#1D4ED8] shrink-0">
                      {item.number}
                    </span>
                    <span className="text-sm sm:text-[15px] font-semibold text-[#0F172A] leading-snug">
                      {item.question}
                    </span>
                  </div>
                  {!isOpen && (
                    <p className="text-xs sm:text-sm text-[#64748B] mt-1 pl-7 line-clamp-2">
                      {item.summary}
                    </p>
                  )}
                </div>

                <span className="shrink-0 mt-0.5 text-[#64748B]" aria-hidden="true">
                  {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </span>
              </button>

              {isOpen && (
                <div
                  id={`answer-${item.id}`}
                  className="px-5 pb-5 pt-1 bg-[#F8FAFC] border-t border-[#F1F5F9]"
                >
                  <p className="text-sm font-semibold text-[#0F172A] pl-7 mb-2.5">
                    {item.summary}
                  </p>
                  <ul className="space-y-2 pl-7 text-sm text-[#334155] leading-relaxed">
                    {item.details.map((line, i) => (
                      <li key={i} className="list-disc ml-4">
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
