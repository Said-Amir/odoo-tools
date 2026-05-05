# Copyright 2026 Saïd Maktabi
# License LGPL-3.0 or later (https://www.gnu.org/licenses/lgpl-3.0.html)

import io
import traceback
from contextlib import redirect_stdout
from datetime import datetime
from pprint import pformat

from odoo import Command, api, fields, models
from odoo.api import Environment
from odoo.tools.safe_eval import safe_eval


class WebPythonScript(models.Model):
    _name = "web.python.script"
    _inherit = ["mail.thread"]
    _description = "Web Python Script"
    _order = "name, id desc"

    name = fields.Char(required=True, default="New Python Script")
    active = fields.Boolean(default=True)

    code = fields.Text(required=True, default="")
    print_output = fields.Text(readonly=True, tracking=True)
    result = fields.Text(readonly=True, tracking=True)
    last_status = fields.Selection(
        [
            ("ok", "OK"),
            ("error", "Error"),
        ],
        readonly=True,
    )
    last_run_mode = fields.Selection(
        [
            ("rollback", "Rollback"),
            ("persist", "Persist"),
        ],
        readonly=True,
    )
    last_run_date = fields.Datetime(readonly=True)

    @api.model
    def _get_script_execution_context(self):
        execution_context = dict(self.env.context)
        if "allowed_company_ids" not in execution_context:
            execution_context["allowed_company_ids"] = self.env.companies.ids
        return execution_context

    @api.model
    def _build_eval_context(self, exec_env):
        return {
            "env": exec_env,
            "user": exec_env.user,
            "uid": exec_env.uid,
            "context": dict(exec_env.context),
            "Command": Command,
            "datetime": datetime,
            "Date": fields.Date,
            "Datetime": fields.Datetime,
            "print": print,
            "len": len,
            "min": min,
            "max": max,
            "sum": sum,
            "sorted": sorted,
            "result": None,
        }

    def _run_script(self, persist=False):
        for script in self:
            script.write({
                "print_output": False,
                "result": False,
                "last_status": False,
            })

            cr = self.env.registry.cursor()
            values = {
                "last_run_mode": "persist" if persist else "rollback",
                "last_run_date": fields.Datetime.now(),
            }

            try:
                execution_context = script._get_script_execution_context()
                exec_env = Environment(cr, self.env.uid, execution_context)
                eval_context = script._build_eval_context(exec_env)

                stdout_buffer = io.StringIO()
                with redirect_stdout(stdout_buffer):
                    safe_eval(
                        script.code or "",
                        eval_context,
                        mode="exec",
                        nocopy=True,
                    )

                printed_output = stdout_buffer.getvalue().strip()
                result_value = eval_context.get("result")

                values.update({
                    "print_output": printed_output or False,
                    "result": pformat(result_value) if result_value is not None else False,
                    "last_status": "ok",
                })

                if persist:
                    cr.commit()
                else:
                    cr.rollback()

            except Exception:
                cr.rollback()
                values.update({
                    "print_output": False,
                    "result": traceback.format_exc(),
                    "last_status": "error",
                })
            finally:
                cr.close()

            script.write(values)

    def action_run_rollback(self):
        self._run_script(persist=False)

    def action_run_persist(self):
        self._run_script(persist=True)

    def action_clear_result(self):
        self.write({
            "print_output": False,
            "result": False,
            "last_status": False,
        })
