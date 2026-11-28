import { useState } from 'react';
import { Cpu, Info, Settings2, ShieldCheck } from 'lucide-react';
import type { ApiEngineId, EngineOptionInfo } from '../types/training';
import { PWAInstallButton } from './PWAInstallButton';

interface EngineSwitcherBarProps {
  engines: EngineOptionInfo[];
  selectedEngine: ApiEngineId;
  onSelectEngine: (engine: ApiEngineId) => void;
  lastUsedModel: string | null;
  lastFallbackTriggered: boolean;
  onOpenApiConfig: () => void;
  isApiConfigActive?: boolean;
}

const DEFAULT_ENGINES: EngineOptionInfo[] = [
  {
    id: 'auto',
    label: '自动容灾',
    modelName: 'gemini-4-hydrogen -> gemini-3.1-flash-lite',
    description: '优先使用主力通道，遇到 503 拥堵自动重试并切换可用备用通道',
    available: false,
    supportsWebSearch: true,
    setupHint: '请在项目根目录 .env 文件或部署平台的环境变量中配置任意可用 API 密钥后刷新页面。',
  },
  {
    id: 'deepseek-flash',
    label: 'DeepSeek-V4.1-Flash',
    modelName: 'deepseek-flash',
    description: '需在服务端环境变量添加 DEEPSEEK_API_KEY 后自动启用',
    available: false,
    supportsWebSearch: false,
    setupHint:
      '请在项目根目录 .env 文件或部署平台的环境变量中新增 DEEPSEEK_API_KEY，重启服务后即可启用 DeepSeek 通道。',
  },
  {
    id: 'deepseek-v4-pro',
    label: 'DeepSeek-V4-Pro',
    modelName: 'deepseek-v4-pro',
    description: '需在服务端环境变量添加 DEEPSEEK_API_KEY 后自动启用',
    available: false,
    supportsWebSearch: false,
    setupHint:
      '请在项目根目录 .env 文件或部署平台的环境变量中新增 DEEPSEEK_API_KEY 后自动启用。',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 主力',
    modelName: 'gemini-4-hydrogen',
    description: '深度推理与实时联网搜索主力通道',
    available: false,
    supportsWebSearch: true,
    setupHint:
      '请在项目根目录 .env 文件或部署平台的环境变量中新增 GEMINI_API_KEY 后自动启用。',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 极速',
    modelName: 'gemini-3.1-flash-lite',
    description: '低负载高可用通道，高峰期响应更快更稳',
    available: false,
    supportsWebSearch: true,
    setupHint:
      '请在项目根目录 .env 文件或部署平台的环境变量中新增 GEMINI_API_KEY 后自动启用。',
  },
];

export function EngineSwitcherBar({
  engines,
  selectedEngine,
  onSelectEngine,
  lastUsedModel,
  lastFallbackTriggered,
  onOpenApiConfig,
  isApiConfigActive = false,
}: EngineSwitcherBarProps) {
  const list = engines.length > 0 ? engines : DEFAULT_ENGINES;
  const activeItem = list.find((e) => e.id === selectedEngine) ?? list[0];
  const [setupNotice, setSetupNotice] = useState<string | null>(null);

  const handleEngineClick = (engine: EngineOptionInfo) => {
    if (!engine.available) {
      setSetupNotice(
        engine.setupHint ||
          '该通道尚未配置服务端密钥，请前往「API 配置」查看 .env 与环境变量接入指南。'
      );
      return;
    }
    setSetupNotice(null);
    onSelectEngine(engine.id);
  };

  return (
    <div className="hidden md:block bg-white border-b border-[#E4E7EC]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 space-y-2">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526071] whitespace-nowrap shrink-0">
              <Cpu className="w-3.5 h-3.5 text-[#2554C7]" />
              <span>API 通道</span>
            </div>

            <div
              role="radiogroup"
              aria-label="选择模型与 API 通道"
              className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg overflow-x-auto max-w-full"
            >
              {list.map((engine) => {
                const isSelected = engine.id === selectedEngine && engine.available;
                return (
                  <button
                    key={engine.id}
                    type="button"
                    title={engine.description}
                    onClick={() => handleEngineClick(engine)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      !engine.available
                        ? 'text-[#94A3B8] hover:text-[#526071]'
                        : isSelected
                        ? 'bg-white text-[#1D429E] shadow-xs'
                        : 'text-[#526071] hover:text-[#111827]'
                    }`}
                  >
                    {engine.label}
                    {!engine.available ? ' (待配置)' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between xl:justify-end gap-x-3 gap-y-1.5 text-xs text-[#64748B] min-w-0">
            <span className="truncate max-w-full sm:max-w-md">{activeItem.description}</span>
            {lastUsedModel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono-num text-[#334155] whitespace-nowrap">
                  {lastFallbackTriggered && (
                    <ShieldCheck className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                  )}
                  最近响应：{lastUsedModel}
                  {lastFallbackTriggered ? '（已自动容灾）' : ''}
                </span>
              </>
            )}

            <PWAInstallButton compact />

            <button
              type="button"
              onClick={onOpenApiConfig}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isApiConfigActive
                  ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                  : 'bg-white border-[#D0D5DD] text-[#344054] hover:border-[#2554C7] hover:text-[#2554C7]'
              }`}
              title="打开 API 接入与配置中心"
            >
              <Settings2 className="w-3.5 h-3.5" />
              API 配置
            </button>
          </div>
        </div>

        {setupNotice && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#F8FAFF] border border-[#DBEAFE] text-xs text-[#1E40AF]">
            <div className="flex items-center gap-2 min-w-0">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>{setupNotice}</span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSetupNotice(null);
                  onOpenApiConfig();
                }}
                className="font-medium text-[#2554C7] hover:underline whitespace-nowrap cursor-pointer"
              >
                前往 API 配置中心 →
              </button>
              <button
                type="button"
                onClick={() => setSetupNotice(null)}
                className="text-[#64748B] hover:text-[#111827] whitespace-nowrap cursor-pointer"
              >
                知道了
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
