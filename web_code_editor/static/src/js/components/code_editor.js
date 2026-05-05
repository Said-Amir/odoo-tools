/** @odoo-module **/
/** 
    Copyright 2026 Saïd Maktabi
    License LGPL-3.0 or later (https://www.gnu.org/licenses/lgpl-3.0.html)
**/

import { Component, onMounted, onWillUnmount, onWillUpdateProps, useRef } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";

const STATIC_HINTS = [
    { text: "env", displayText: "env", className: "cm-hint-odoo-global" },
    { text: "context", displayText: "context", className: "cm-hint-odoo-global" },
    { text: "user", displayText: "user", className: "cm-hint-odoo-global" },
    { text: "uid", displayText: "uid", className: "cm-hint-odoo-global" },
    { text: "Date", displayText: "Date", className: "cm-hint-odoo-global" },
    { text: "Datetime", displayText: "Datetime", className: "cm-hint-odoo-global" },
    { text: "Command", displayText: "Command", className: "cm-hint-odoo-global" },
    { text: "print", displayText: "print", className: "cm-hint-odoo-global" },
    { text: "len", displayText: "len", className: "cm-hint-odoo-global" },
    { text: "sorted", displayText: "sorted", className: "cm-hint-odoo-global" },
    { text: "result = ", displayText: "result =", className: "cm-hint-odoo-snippet" },
    { text: "env[''].search([])", displayText: "env['model'].search([])", className: "cm-hint-odoo-snippet" },
    { text: "env[''].browse()", displayText: "env['model'].browse()", className: "cm-hint-odoo-snippet" },
    { text: ".mapped('')", displayText: ".mapped('field')", className: "cm-hint-odoo-snippet" },
    { text: ".filtered(lambda r: )", displayText: ".filtered(lambda r: ...)", className: "cm-hint-odoo-snippet" },
    { text: ".write({})", displayText: ".write({...})", className: "cm-hint-odoo-snippet" },
    { text: ".create({})", displayText: ".create({...})", className: "cm-hint-odoo-snippet" },
    { text: ".with_context()", displayText: ".with_context(...)", className: "cm-hint-odoo-snippet" },
];

export class CodeEditor extends Component {
    setup() {
        this.editorRef = useRef("editor");
        this.rpc = useService("rpc");
        this.cm = null;
        this.modelAutocompleteCache = new Map();
        this.modelMembersCache = new Map();

        onMounted(() => {
            this._initCodeMirror();
        });

        onWillUpdateProps((nextProps) => {
            if (!this.cm) {
                return;
            }
            const nextValue = nextProps.value || "";
            if (nextValue !== this.cm.getValue()) {
                const cursor = this.cm.getCursor();
                this.cm.setValue(nextValue);
                this.cm.setCursor(cursor);
            }
            this.cm.setOption("readOnly", !!nextProps.readonly);
            this.cm.refresh();
        });

        onWillUnmount(() => {
            if (this.cm) {
                this.cm.toTextArea?.();
                this.cm = null;
            }
        });
    }

    _initCodeMirror() {
        const textarea = this.editorRef.el;
        const CodeMirror = window.CodeMirror;

        if (!CodeMirror || !textarea) {
            console.error("CodeMirror not available");
            return;
        }

        this.cm = CodeMirror.fromTextArea(textarea, {
            mode: "python",
            lineNumbers: true,
            indentUnit: 4,
            tabSize: 4,
            indentWithTabs: false,
            lineWrapping: false,
            viewportMargin: Infinity,
            smartIndent: true,
            matchBrackets: true,
            autofocus: false,
            readOnly: !!this.props.readonly,
            styleActiveLine: true,
            theme: "default",
            extraKeys: {
                "Ctrl-Space": async (cm) => {
                    await this.openAutocomplete(cm);
                },
                "Cmd-Space": async (cm) => {
                    await this.openAutocomplete(cm);
                },
                Tab: (cm) => {
                    if (cm.somethingSelected()) {
                        cm.indentSelection("add");
                    } else {
                        cm.replaceSelection("    ", "end");
                    }
                },
            },
        });

        this.cm.setValue(this.props.value || "");
        this.cm.setSize("100%", "100%");
        this.cm.refresh();

        this.cm.on("change", (cm, changeObj) => {
            if (changeObj.origin === "setValue") {
                return;
            }
            const value = cm.getValue();
            if (this.props.onChange) {
                this.props.onChange(value);
            }
        });
    }

    async openAutocomplete(cm) {
        const CodeMirror = window.CodeMirror;
        if (!CodeMirror || !CodeMirror.showHint) {
            return;
        }

        const hints = await this._buildHints(cm);

        if (!hints || !hints.list.length) {
            return;
        }

        CodeMirror.showHint(cm, () => hints, {
            completeSingle: false,
        });
    }

    async _buildHints(cm) {
        const cursor = cm.getCursor();
        const line = cm.getLine(cursor.line);
        const beforeCursor = line.slice(0, cursor.ch);

        const modelMatch = beforeCursor.match(/env\[['"]([^'"]*)$/);
        if (modelMatch) {
            const partialModel = modelMatch[1] || "";
            return await this._getModelHints(cm, partialModel);
        }

        const directMemberMatch = beforeCursor.match(/env\[['"]([^'"]+)['"]\]\.([A-Za-z0-9_]*)$/);
        if (directMemberMatch) {
            const modelName = directMemberMatch[1];
            const partialMember = directMemberMatch[2] || "";
            return await this._getModelMemberHints(cm, modelName, partialMember);
        }

        const variableMemberMatch = beforeCursor.match(/\b([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z0-9_]*)$/);
        if (variableMemberMatch) {
            const variableName = variableMemberMatch[1];
            const partialMember = variableMemberMatch[2] || "";
            const inferredModel = this._inferVariableModel(cm, variableName);
            if (inferredModel) {
                return await this._getModelMemberHints(cm, inferredModel, partialMember);
            }
        }

        return this._getStaticHints(cm);
    }

    _inferVariableModel(cm, variableName) {
        const content = cm.getValue();
        const lines = content.split("\n");

        const patterns = [
            new RegExp(String.raw`\b${variableName}\s*=\s*env\[['"]([^'"]+)['"]\]\s*$`),
            new RegExp(String.raw`\b${variableName}\s*=\s*env\[['"]([^'"]+)['"]\]\.(?:search|browse|create|new|sudo|with_context|with_company)\s*\(`),
            new RegExp(String.raw`\b${variableName}\s*=\s*env\[['"]([^'"]+)['"]\]\.[A-Za-z_][A-Za-z0-9_]*\s*\(`),
        ];

        for (let i = lines.length - 1; i >= 0; i--) {
            const line = lines[i];
            for (const pattern of patterns) {
                const match = line.match(pattern);
                if (match) {
                    return match[1];
                }
            }
        }

        return null;
    }

    async _getModelHints(cm, partialModel) {
        const from = {
            line: cm.getCursor().line,
            ch: cm.getCursor().ch - partialModel.length,
        };
        const to = cm.getCursor();

        const cacheKey = partialModel;
        const cached = this.modelAutocompleteCache.get(cacheKey);
        if (cached) {
            return {
                from,
                to,
                list: cached,
            };
        }

        const res = await this.rpc("/web_code_editor/autocomplete/models", {
            query: partialModel,
            limit: 50,
        });

        const list = (res.items || []).map((item) => ({
            text: item.label,
            displayText: item.detail ? `${item.label} — ${item.detail}` : item.label,
            className: "cm-hint-odoo-model",
        }));

        this.modelAutocompleteCache.set(cacheKey, list);

        return {
            from,
            to,
            list,
        };
    }

    async _getModelMemberHints(cm, modelName, partialMember) {
        const from = {
            line: cm.getCursor().line,
            ch: cm.getCursor().ch - partialMember.length,
        };
        const to = cm.getCursor();

        const executionContext = this.props.executionContext || {};
        const cacheKey = `${modelName}::${partialMember}`;

        const cached = this.modelMembersCache.get(cacheKey);
        if (cached) {
            return {
                from,
                to,
                list: cached,
            };
        }

        const res = await this.rpc("/web_code_editor/autocomplete/model_members", {
            model_name: modelName,
            query: partialMember,
            execution_context: executionContext,
        });

        const list = (res.items || []).map((item) => {
            let className = "cm-hint-odoo-model-member";
            if (item.type === "field") {
                className = "cm-hint-odoo-field";
            } else if (item.type === "method") {
                className = "cm-hint-odoo-method";
            }

            let text = item.label;
            if (item.type === "method") {
                text = `${item.label}()`;
            }

            return {
                text,
                displayText: item.detail ? `${item.label} — ${item.detail}` : item.label,
                className,
            };
        });

        this.modelMembersCache.set(cacheKey, list);

        return {
            from,
            to,
            list,
        };
    }

    _getStaticHints(cm) {
        const cursor = cm.getCursor();
        const token = cm.getTokenAt(cursor);
        const currentWord = (token && token.string ? token.string : "").trim();

        const list = STATIC_HINTS.filter((item) => {
            if (!currentWord) {
                return true;
            }
            return (
                item.displayText.toLowerCase().includes(currentWord.toLowerCase()) ||
                item.text.toLowerCase().includes(currentWord.toLowerCase())
            );
        });

        return {
            from: {
                line: cursor.line,
                ch: token ? token.start : cursor.ch,
            },
            to: {
                line: cursor.line,
                ch: token ? token.end : cursor.ch,
            },
            list,
        };
    }
}

CodeEditor.template = "web_code_editor.CodeEditor";
CodeEditor.props = {
    value: { type: String, optional: true },
    readonly: { type: Boolean, optional: true },
    onChange: { type: Function, optional: true },
    executionContext: { type: Object, optional: true },
};