/** @odoo-module **/
/** 
    Copyright 2026 Saïd Maktabi
    License LGPL-3.0 or later (https://www.gnu.org/licenses/lgpl-3.0.html)
**/


import { standardFieldProps } from "@web/views/fields/standard_field_props";
import { registry } from "@web/core/registry";
import { Component } from "@odoo/owl";

import { CodeEditor } from "../components/code_editor";

export class CodeEditorField extends Component {
    get value() {
        return this.props.value || "";
    }

    get executionContext() {
        return (this.props.record && this.props.record.context) || {};
    }

    onChange(value) {
        this.props.update(value);
    }
}

CodeEditorField.template = "web_code_editor.CodeEditorField";
CodeEditorField.components = { CodeEditor };
CodeEditorField.props = {
    ...standardFieldProps,
};
CodeEditorField.supportedTypes = ["text"];

registry.category("fields").add("code_editor", CodeEditorField);