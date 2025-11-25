interface ValidationResult {
  isValid: boolean;
  reason?: string;
  severity: "pass" | "warning" | "reject";
  suggestedAction?: "send" | "regenerate" | "discard";
}

interface ValidationRule {
  name: string;
  check: (message: string) => boolean;
  reason: string;
  severity: "warning" | "reject";
}

const ERROR_PATTERNS = [
  /\berror\b/i,
  /\bfailed\b.*\b(to|load|fetch|get)\b/i,
  /\bundefined\b/i,
  /\bnull\b/i,
  /\bNaN\b/,
  /\bexception\b/i,
  /\bI (cannot|can't|am unable to|don't have|have no)\b.*\b(access|data|information|memory)\b/i,
  /\bI('m| am) (just )?an? (AI|language model|bot|assistant)\b/i,
  /\bAs an AI\b/i,
  /\bI don't have (the ability|access|real-time|live)\b/i,
  /\b(sorry|apologize),?\s*(but\s*)?(I|as)\b/i,
  /\bI('m| am) not able to\b/i,
  /\bI (can't|cannot) (actually|really)\b/i,
  /\bno data (available|found)\b/i,
  /\b(database|server|api|connection)\s*(error|failed|unavailable)\b/i,
  /\bplease try again\b/i,
  /\bsomething went wrong\b/i,
];

const BOT_PATTERNS = [
  /^(Hello|Hi|Hey)!?\s*(How can I|What can I|I'm here to)\b/i,
  /\bHow can I (help|assist) you (today|now)?\b/i,
  /\bIs there anything (else )?(I can|you'd like)\b/i,
  /\bFeel free to ask\b/i,
  /\bI'm happy to help\b/i,
  /\bLet me know if you (need|have|want)\b/i,
  /\bDon't hesitate to\b/i,
  /^Sure!?\s*Here's\b/i,
  /^Of course!?\s/i,
  /^Absolutely!?\s/i,
  /^Certainly!?\s/i,
  /^Great question!?\s/i,
  /\b(Hope|I hope) (this|that) helps!?\s*$/i,
  /\bPlease (let me know|feel free)\b/i,
  /^\[.*\]$/,
  /^<.*>$/,
  /\*\*[^*]+\*\*/,
  /^#{1,6}\s/,
];

const FORMAT_PATTERNS = [
  /^[A-Z][a-z]+:/,
  /^\d+\.\s/,
  /^[-*]\s/,
  /\n[-*]\s/,
  /\n\d+\.\s/,
  /```[\s\S]*```/,
  /`[^`]+`/,
];

const OVERLY_FORMAL_PATTERNS = [
  /\bFurthermore\b/i,
  /\bMoreover\b/i,
  /\bIn conclusion\b/i,
  /\bTo summarize\b/i,
  /\bIt is important to note\b/i,
  /\bIt should be noted\b/i,
  /\bIn this regard\b/i,
  /\bWith respect to\b/i,
  /\bPer se\b/i,
  /\bVis-à-vis\b/i,
  /\bIpso facto\b/i,
];

const SELF_REFERENCE_PATTERNS = [
  /\bmy (programming|training|data|knowledge|database)\b/i,
  /\bI was (trained|programmed|designed|created)\b/i,
  /\bmy (creators|developers|makers)\b/i,
  /\bOpenAI\b/i,
  /\bGPT\b/i,
  /\bChatGPT\b/i,
  /\blarge language model\b/i,
  /\bLLM\b/i,
  /\bneural network\b/i,
  /\bmachine learning\b/i,
];

const validationRules: ValidationRule[] = [
  {
    name: "error_message",
    check: (msg) => ERROR_PATTERNS.some((p) => p.test(msg)),
    reason: "Contains error-like language or inability statement",
    severity: "reject",
  },
  {
    name: "bot_greeting",
    check: (msg) => BOT_PATTERNS.some((p) => p.test(msg)),
    reason: "Contains bot-like greeting or response pattern",
    severity: "reject",
  },
  {
    name: "ai_self_reference",
    check: (msg) => SELF_REFERENCE_PATTERNS.some((p) => p.test(msg)),
    reason: "References AI/bot nature or training",
    severity: "reject",
  },
  {
    name: "overly_formal",
    check: (msg) => OVERLY_FORMAL_PATTERNS.some((p) => p.test(msg)),
    reason: "Uses overly formal academic language",
    severity: "warning",
  },
  {
    name: "markdown_formatting",
    check: (msg) => FORMAT_PATTERNS.some((p) => p.test(msg)),
    reason: "Contains markdown or structured formatting",
    severity: "reject",
  },
  {
    name: "too_short",
    check: (msg) => msg.trim().length < 2,
    reason: "Message is too short or empty",
    severity: "reject",
  },
  {
    name: "too_long",
    check: (msg) => msg.length > 450,
    reason: "Message exceeds Twitch character limit",
    severity: "reject",
  },
  {
    name: "excessive_caps",
    check: (msg) => {
      const letters = msg.replace(/[^a-zA-Z]/g, "");
      if (letters.length < 10) return false;
      const caps = letters.replace(/[^A-Z]/g, "").length;
      return caps / letters.length > 0.7;
    },
    reason: "Excessive capitalization",
    severity: "warning",
  },
  {
    name: "excessive_punctuation",
    check: (msg) => /[!?]{3,}/.test(msg) || /\.{4,}/.test(msg),
    reason: "Excessive punctuation",
    severity: "warning",
  },
  {
    name: "repeated_chars",
    check: (msg) => /(.)\1{5,}/.test(msg),
    reason: "Excessive repeated characters",
    severity: "warning",
  },
  {
    name: "starts_with_action",
    check: (msg) => /^\*[^*]+\*$/.test(msg.trim()),
    reason: "Starts with roleplay action format",
    severity: "warning",
  },
  {
    name: "placeholder_text",
    check: (msg) =>
      /\[(insert|your|name|placeholder|example)\]/i.test(msg) ||
      /\{[^}]+\}/.test(msg),
    reason: "Contains placeholder or template text",
    severity: "reject",
  },
  {
    name: "empty_response",
    check: (msg) => /^[\s\n]*$/.test(msg),
    reason: "Message is empty or whitespace only",
    severity: "reject",
  },
];

export class MessageValidator {
  private rejectedCount = 0;
  private passedCount = 0;
  private warningCount = 0;

  validate(message: string, botName?: string): ValidationResult {
    const trimmedMessage = message.trim();

    if (!trimmedMessage) {
      this.rejectedCount++;
      return {
        isValid: false,
        reason: "Empty message",
        severity: "reject",
        suggestedAction: "discard",
      };
    }

    const failures: { rule: ValidationRule; matched: boolean }[] = [];
    const warnings: { rule: ValidationRule; matched: boolean }[] = [];

    for (const rule of validationRules) {
      const matched = rule.check(trimmedMessage);
      if (matched) {
        if (rule.severity === "reject") {
          failures.push({ rule, matched });
        } else {
          warnings.push({ rule, matched });
        }
      }
    }

    if (failures.length > 0) {
      this.rejectedCount++;
      const reasons = failures.map((f) => f.rule.reason).join("; ");
      console.log(
        `[MessageValidator] REJECTED (${botName || "unknown"}): "${trimmedMessage.substring(0, 100)}..." - ${reasons}`
      );
      return {
        isValid: false,
        reason: reasons,
        severity: "reject",
        suggestedAction: failures.some(
          (f) =>
            f.rule.name === "error_message" || f.rule.name === "ai_self_reference"
        )
          ? "regenerate"
          : "discard",
      };
    }

    if (warnings.length > 0) {
      this.warningCount++;
      const reasons = warnings.map((w) => w.rule.reason).join("; ");
      console.log(
        `[MessageValidator] WARNING (${botName || "unknown"}): "${trimmedMessage.substring(0, 50)}..." - ${reasons}`
      );
      return {
        isValid: true,
        reason: reasons,
        severity: "warning",
        suggestedAction: "send",
      };
    }

    this.passedCount++;
    return {
      isValid: true,
      severity: "pass",
      suggestedAction: "send",
    };
  }

  cleanMessage(message: string): string {
    let cleaned = message.trim();

    cleaned = cleaned.replace(/\*\*([^*]+)\*\*/g, "$1");
    cleaned = cleaned.replace(/\*([^*]+)\*/g, "$1");
    cleaned = cleaned.replace(/`([^`]+)`/g, "$1");
    cleaned = cleaned.replace(/^#{1,6}\s+/gm, "");

    cleaned = cleaned.replace(/^[-*]\s+/gm, "");
    cleaned = cleaned.replace(/^\d+\.\s+/gm, "");

    cleaned = cleaned.replace(/\n+/g, " ");

    cleaned = cleaned.replace(/\s{2,}/g, " ");

    if (cleaned.length > 450) {
      cleaned = cleaned.substring(0, 447) + "...";
    }

    return cleaned.trim();
  }

  getStats() {
    return {
      passed: this.passedCount,
      rejected: this.rejectedCount,
      warnings: this.warningCount,
      total: this.passedCount + this.rejectedCount,
      passRate:
        this.passedCount + this.rejectedCount > 0
          ? (
              (this.passedCount / (this.passedCount + this.rejectedCount)) *
              100
            ).toFixed(1) + "%"
          : "N/A",
    };
  }

  resetStats() {
    this.passedCount = 0;
    this.rejectedCount = 0;
    this.warningCount = 0;
  }
}

export const messageValidator = new MessageValidator();
