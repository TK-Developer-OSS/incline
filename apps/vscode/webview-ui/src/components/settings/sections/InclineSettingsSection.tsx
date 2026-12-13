import { VSCodeCheckbox, VSCodeDropdown, VSCodeOption, VSCodeTextArea } from "@vscode/webview-ui-toolkit/react"
import { memo } from "react"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { useExtensionState } from "@/context/ExtensionStateContext"
import { languageOptions } from "@shared/Languages"
import Section from "../Section"
import { updateSetting } from "../utils/settingsHandlers"

// レート制限 / 自動リトライの項目。空欄 = 既定 (placeholder の値)。JSON 1 つにして保存する。
const RATE_LIMIT_FIELDS: { key: string; label: string; placeholder: string; help: string }[] = [
	{ key: "maxRetries", label: "Max auto-retries", placeholder: "2", help: "Automatic retries after a rate-limit / quota error (consecutive failures without progress). 0 disables automatic retry." },
	{ key: "retryDelaySec", label: "Retry wait (sec)", placeholder: "60", help: "Wait before the first retry. It doubles with each consecutive failure (up to 20 min). A longer \"retry in Ns\" hint from the server wins." },
	{ key: "minSpacingSec", label: "Min spacing between requests (sec)", placeholder: "provider default (Gemini 15)", help: "Minimum gap between API requests, including the SDK's internal retries." },
	{ key: "rpm", label: "Requests per minute (RPM)", placeholder: "provider default (Gemini 5)", help: "Target ceiling for the throttle and the gauge. Keep it below your real plan limit." },
	{ key: "tpm", label: "Tokens per minute (TPM)", placeholder: "provider default (Gemini 150000)", help: "Target ceiling for tokens (input + output + cache) per minute." },
	{ key: "requestDelaySec", label: "Wait per request (sec)", placeholder: "5", help: "Fixed wait before every model request, always. 0 disables it. (The minimum spacing above only fills the gap since the previous request.)" },
	{ key: "toolDelaySec", label: "Wait before each action (sec)", placeholder: "10", help: "Fixed wait before every tool execution. 0 disables it." },
	{ key: "toolAfterDelaySec", label: "Wait after each action (sec)", placeholder: "5", help: "Fixed wait after every tool execution, before the result goes back to the model. 0 disables it." },
]

const parseRateLimit = (json: string | undefined): Record<string, number> => {
	try {
		const parsed = json ? JSON.parse(json) : {}
		return parsed && typeof parsed === "object" ? parsed : {}
	} catch {
		return {}
	}
}

const InclineSettingsSection = () => {
	const { ntfyTopic, inclineDebugMode, inclineMcpEnabled, inclineRateLimit, inclineTaskLanguage, inclineTaskTranslate, inclineTaskTranslateTo, inclineWorkingAgreements, inclineExtraPrompt } =
		useExtensionState()
	const rateLimit = parseRateLimit(inclineRateLimit)
	const setRateLimit = (key: string, value: string) => {
		const next = { ...rateLimit }
		const n = Number.parseFloat(value)
		if (value.trim() === "" || !Number.isFinite(n) || n < 0) {
			delete next[key]
		} else {
			next[key] = n
		}
		updateSetting("inclineRateLimitJson", JSON.stringify(next))
	}

	return (
		<div className="p-4 space-y-4">
			<Section>
				<div className="space-y-4">
					<div className="space-y-2">
						<Label className="text-sm font-medium text-foreground">NTFY Topic</Label>
						<p className="text-xs text-muted-foreground">
							The topic/room key for NTFY notifications.
						</p>
						<Input
							value={ntfyTopic || ""}
							onChange={(e) => updateSetting("ntfyTopic", e.target.value)}
							placeholder=""
						/>
					</div>
				</div>
			</Section>

			{/* レート制限 / 自動リトライ (空欄 = 既定)。VS Code 設定 incline.rateLimit.* より優先する */}
			<Section>
				<div className="space-y-3" data-testid="incline-rate-limit">
					<Label className="text-sm font-medium text-foreground">Rate limit / auto-retry</Label>
					<p className="text-xs text-muted-foreground">
						Throttling and automatic retry after rate-limit / quota errors. Leave a field empty to use the default. Changes
						take effect immediately. These override the VS Code settings incline.rateLimit.*.
					</p>
					{RATE_LIMIT_FIELDS.map((f) => (
						<div className="space-y-1" key={f.key}>
							<Label className="text-xs text-foreground">{f.label}</Label>
							<Input
								type="number"
								min={0}
								value={rateLimit[f.key] ?? ""}
								placeholder={f.placeholder}
								onChange={(e) => setRateLimit(f.key, e.target.value)}
							/>
							<p className="text-xs text-muted-foreground">{f.help}</p>
						</div>
					))}
				</div>
			</Section>

			{/* Incline Tasks の記述言語と、リフレッシュ時の母国語への AI 翻訳 */}
			<Section>
				<div className="space-y-3" data-testid="incline-task-language">
					<Label className="text-sm font-medium text-foreground">Task language</Label>
					<VSCodeDropdown
						value={inclineTaskLanguage === "english" ? "english" : "free"}
						data-testid="incline-task-language-select"
						onChange={(e: any) => updateSetting("inclineTaskLanguage", e.target.value === "english" ? "english" : "free")}>
						<VSCodeOption value="free">Free (no instruction)</VSCodeOption>
						<VSCodeOption value="english">English</VSCodeOption>
					</VSCodeDropdown>
					<p className="text-xs text-muted-foreground">
						Free: the AI writes task.md in whatever language it likes (the current behavior). English: the system prompt tells
						the AI to write task titles, notes and reports in English. Text written by you is never changed.
					</p>
					<VSCodeCheckbox
						checked={inclineTaskTranslate === true}
						data-testid="incline-task-translate"
						onChange={(e: any) => updateSetting("inclineTaskTranslate", e.target.checked === true)}>
						Translate on refresh
					</VSCodeCheckbox>
					<Label className="text-xs text-foreground">Translate into</Label>
					<VSCodeDropdown
						value={inclineTaskTranslateTo || ""}
						data-testid="incline-task-translate-to"
						onChange={(e: any) => updateSetting("inclineTaskTranslateTo", e.target.value)}>
						<VSCodeOption value="">Auto (VS Code display language)</VSCodeOption>
						{languageOptions
							.filter((o) => o.key !== "en")
							.map((o) => (
								<VSCodeOption key={o.key} value={o.key}>
									{o.display}
								</VSCodeOption>
							))}
					</VSCodeDropdown>
					<p className="text-xs text-muted-foreground">
						When you press Refresh in INCLINE Tasks, titles and history lines that are not in that language
						are translated into the language selected here by the AI you have configured, and shown in gray under the original. The original in task.md is
						never changed. Only new or changed lines are sent (translations are cached), so it uses tokens only for them.
					</p>
				</div>
			</Section>

			{/* 無人運転エージェントの作法 (Cline の元のシステムプロンプトの後ろに足す) と、ユーザーの追加の指示 */}
			<Section>
				<div className="space-y-3" data-testid="incline-prompt-settings">
					<VSCodeCheckbox
						checked={inclineWorkingAgreements !== false}
						data-testid="incline-working-agreements"
						onChange={(e: any) => updateSetting("inclineWorkingAgreements", e.target.checked === true)}>
						Working agreements
					</VSCodeCheckbox>
					<p className="text-xs text-muted-foreground">
						Appends INCLINE's rules for an unattended agent (report instead of closing, show instead of asking, never wait
						idle, test before publishing, and so on; see the README) to Cline's original system prompt. Takes effect for new
						sessions.
					</p>
					<Label className="text-xs text-foreground">Additional instructions</Label>
					<VSCodeTextArea
						rows={6}
						value={inclineExtraPrompt ?? ""}
						data-testid="incline-extra-prompt"
						placeholder="Your own rules for the AI, added after the working agreements."
						onInput={(e: any) => updateSetting("inclineExtraPrompt", e.target.value ?? "")}
						style={{ width: "100%" }}
					/>
					<p className="text-xs text-muted-foreground">
						Added to the end of the system prompt as written. Use it for project-independent habits you keep repeating to the
						AI. Takes effect for new sessions.
					</p>
				</div>
			</Section>

			{/* MCP サーバの有効 / 無効と、MCP からのセッション操作の許可 */}
			<Section>
				<div className="space-y-3">
					<VSCodeCheckbox
						checked={inclineMcpEnabled !== false}
						data-testid="incline-mcp-enabled"
						onChange={(e: any) => updateSetting("inclineMcpEnabled", e.target.checked === true)}>
						Enable MCP server
					</VSCodeCheckbox>
					<p className="text-xs text-muted-foreground">
						Lets an external agent (for example a supervising AI) use this window's INCLINE: read and write the task board and
						messages, read the status (model, rate limits), and drive the AI (send prompts, cancel, end the session; your
						Auto-approve settings still apply). The server listens on 127.0.0.1 only, with token authentication. The port is chosen automatically
						per window, and the connection info is available in this window's integrated terminals as the environment
						variables INCLINE_MCP_URL / INCLINE_MCP_TOKEN. Switching takes effect immediately, no restart needed.
					</p>
				</div>
			</Section>

			{/* デバッグモード: MCP の接続先を ~/.incline/run に公開し、別の VS Code / 外部のエージェントからも接続できるようにする */}
			<Section>
				<div className="space-y-2">
					<VSCodeCheckbox
						checked={inclineDebugMode === true}
						data-testid="incline-debug-mode"
						onChange={(e: any) => updateSetting("inclineDebugMode", e.target.checked === true)}>
						Debug mode
					</VSCodeCheckbox>
					<p className="text-xs text-muted-foreground">
						Off (standard): the MCP connection info exists only in this window's integrated terminals (environment
						variables), so it can be used from this VS Code only. On: the connection info (port and token) is also
						written to ~/.incline/run/mcp-&lt;port&gt;.json, so another VS Code or an external agent (a supervising
						AI) can connect. MCP stays limited to 127.0.0.1 with token authentication.
					</p>
				</div>
			</Section>
		</div>
	)
}

export default memo(InclineSettingsSection)
