import { useMemo, useState } from 'react';
import {
  ArrowRight,
  HeartPulse,
  Leaf,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { ExecutiveSummary } from '../types/sst';
import {
  buildSmsPillarPortalCards,
  type SmsPillar,
} from '../utils/overviewHelpers';
import { BRAND_LOGO_PATH } from './ModuleLogos';
import { PWAInstallButton } from './PWAInstallButton';

interface PortalHomeViewProps {
  summary: ExecutiveSummary;
  loading: boolean;
  onSelectPillar: (pillar: SmsPillar) => void;
}

export function PortalHomeView({
  summary,
  loading,
  onSelectPillar,
}: PortalHomeViewProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  const portalPillarCards = useMemo(
    () => buildSmsPillarPortalCards(summary),
    [summary]
  );

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
      {/* Clean Portal Header — No Sidebar */}
      <header className="module-themed-header border-b border-teal-500/30 backdrop-blur sticky top-0 z-30 transition-colors duration-300">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="bg-white rounded-lg px-3.5 py-1.5 flex items-center justify-center shrink-0 shadow-xs">
              {!logoFailed ? (
                <img
                  src={BRAND_LOGO_PATH}
                  alt="DOM Atacadista"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-7 w-auto object-contain select-none"
                />
              ) : (
                <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
                  DOM ATACADISTA
                </span>
              )}
            </div>

            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-white truncate">
                SMS DOM — Gestão Integrada
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
          </div>
        </div>
      </header>

      {/* Centered 3-Pillar Portal Main Canvas */}
      <main className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="max-w-6xl w-full mx-auto space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <p className="text-xs font-medium text-teal-400">
              Segurança · Saúde Ocupacional · Meio Ambiente
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white [text-wrap:balance]">
              Selecione um pilar do SMS DOM
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Acesse o painel operacional completo de Segurança do Trabalho ou acompanhe a implantação dos pilares de Saúde Ocupacional e Meio Ambiente.
            </p>
          </div>

          <section
            aria-label="Pilares independentes do SMS DOM"
            className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch"
          >
            {portalPillarCards.map((pillar) => {
              const isSeguranca = pillar.key === 'seguranca';
              const isSaude = pillar.key === 'saude';

              const cardBorderClass = isSeguranca
                ? 'border-teal-500/35 hover:border-teal-400/70 hover:bg-[#131d31]'
                : isSaude
                  ? 'border-slate-800 hover:border-cyan-400/60 hover:bg-[#121c30]'
                  : 'border-slate-800 hover:border-green-400/60 hover:bg-[#121c30]';

              const iconContainerClass = isSeguranca
                ? 'bg-teal-500/12 border-teal-500/35 text-teal-400'
                : isSaude
                  ? 'bg-cyan-500/12 border-cyan-500/35 text-cyan-400'
                  : 'bg-green-500/12 border-green-500/35 text-green-400';

              const buttonClass = isSeguranca
                ? 'bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold'
                : isSaude
                  ? 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/35 font-semibold'
                  : 'bg-green-500/15 hover:bg-green-500/25 text-green-200 border border-green-500/35 font-semibold';

              return (
                <article
                  key={pillar.key}
                  className={`h-full bg-[#111827] border ${cardBorderClass} rounded-xl p-6 sm:p-7 flex flex-col justify-between transition-all duration-200`}
                >
                  <div className="flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`w-14 h-14 rounded-xl border flex items-center justify-center shrink-0 ${iconContainerClass}`}
                        aria-hidden="true"
                      >
                        {isSeguranca ? (
                          <ShieldCheck className="w-7 h-7" />
                        ) : isSaude ? (
                          <HeartPulse className="w-7 h-7" />
                        ) : (
                          <Leaf className="w-7 h-7" />
                        )}
                      </div>

                      {isSeguranca ? (
                        <span className="text-xs font-semibold text-teal-300 whitespace-nowrap pt-1">
                          Ativo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 whitespace-nowrap pt-1">
                          <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Em construção
                        </span>
                      )}
                    </div>

                    <h3 className="mt-6 text-xl font-semibold tracking-tight text-white">
                      {pillar.title}
                    </h3>

                    <p className="mt-2.5 text-sm text-slate-400 leading-relaxed">
                      {pillar.description}
                    </p>

                    {isSeguranca && pillar.metrics ? (
                      <div className="mt-auto pt-6">
                        <div className="grid grid-cols-3 gap-2 pt-4 border-t border-slate-800/80">
                          <div>
                            <p className="text-[11px] text-slate-400">Módulos</p>
                            <p className="text-base font-semibold text-teal-300 font-mono tabular-nums mt-0.5">
                              {pillar.metrics.activeModules} ativos
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-400">Críticas</p>
                            <p
                              className={`text-base font-semibold font-mono tabular-nums mt-0.5 ${
                                loading
                                  ? 'text-slate-500'
                                  : pillar.metrics.criticalPendings > 0
                                    ? 'text-rose-400'
                                    : 'text-emerald-400'
                              }`}
                            >
                              {loading ? '—' : pillar.metrics.criticalPendings}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-400">Conform. NR</p>
                            <p className="text-base font-semibold text-white font-mono tabular-nums mt-0.5">
                              {loading
                                ? '—'
                                : pillar.metrics.complianceRate !== null
                                  ? `${pillar.metrics.complianceRate}%`
                                  : '—'}
                            </p>
                          </div>
                        </div>

                        <p className="mt-3 text-xs text-slate-300 font-mono tabular-nums">
                          {loading
                            ? '6 módulos ativos · sincronizando indicadores...'
                            : pillar.summaryLine}
                        </p>
                      </div>
                    ) : (
                      <div className="mt-auto pt-6">
                        <div className="pt-4 border-t border-slate-800/80">
                          <p className="text-xs text-slate-400 font-mono">
                            {pillar.summaryLine}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-5 mt-5 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => onSelectPillar(pillar.key)}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm rounded-lg transition-colors whitespace-nowrap cursor-pointer ${buttonClass}`}
                    >
                      <span>{pillar.actionLabel}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      </main>
    </div>
  );
}
