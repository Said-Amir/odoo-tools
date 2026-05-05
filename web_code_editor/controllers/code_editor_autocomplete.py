# Copyright 2026 Saïd Maktabi
# License LGPL-3.0 or later (https://www.gnu.org/licenses/lgpl-3.0.html)

from odoo import http
from odoo.http import request


COMMON_MODEL_METHODS = [
    "search",
    "browse",
    "search_count",
    "create",
    "write",
    "unlink",
    "mapped",
    "filtered",
    "sorted",
    "read",
    "read_group",
    "with_context",
    "with_company",
    "sudo",
    "exists",
    "ensure_one",
    "ids",
]


class CodeEditorAutocompleteController(http.Controller):

    @http.route("/web_code_editor/autocomplete/models", type="json", auth="user")
    def autocomplete_models(self, query="", limit=30):
        query = (query or "").strip()
        limit = int(limit or 30)

        domain = []
        if query:
            domain = [("model", "ilike", query)]

        models = request.env["ir.model"].search(domain, order="model asc", limit=limit)

        return {
            "items": [
                {
                    "label": model.model,
                    "type": "model",
                    "detail": model.name or "",
                }
                for model in models
            ]
        }

    @http.route("/web_code_editor/autocomplete/model_members", type="json", auth="user")
    def autocomplete_model_members(self, model_name, query="", execution_context=None):
        execution_context = execution_context or {}
        query = (query or "").strip().lower()

        try:
            model = request.env[model_name].with_context(**execution_context)
        except Exception:
            return {"items": []}

        field_items = []
        for field_name, field in model._fields.items():
            if query and query not in field_name.lower():
                continue
            field_items.append({
                "label": field_name,
                "type": "field",
                "detail": f"{field.type} field",
            })

        method_items = []
        for method_name in COMMON_MODEL_METHODS:
            if query and query not in method_name.lower():
                continue
            method_items.append({
                "label": method_name,
                "type": "method",
                "detail": "model method",
            })

        items = sorted(field_items, key=lambda item: item["label"])[:80]
        items.extend(sorted(method_items, key=lambda item: item["label"]))

        return {"items": items[:100]}
