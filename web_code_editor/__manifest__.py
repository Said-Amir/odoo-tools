# -*- coding: utf-8 -*-
{
    "name": "Web Code Editor",
    "summary": "Reusable code editor widget for backend text fields",
    "version": "16.0.1.0.0",
    "category": "Usability",
    "license": "LGPL-3",
    "depends": ["web"],
    "data": [],
    "assets": {
        "web.assets_backend": [
            # Css/Scss
            "web_code_editor/static/lib/codemirror/lib/codemirror.css",
            "web_code_editor/static/lib/codemirror/addon/hint/show-hint.css",
            "web_code_editor/static/src/scss/code_editor.scss",

            # Js
            "web_code_editor/static/lib/codemirror/lib/codemirror.js",
            "web_code_editor/static/lib/codemirror/mode/python/python.js",
            "web_code_editor/static/lib/codemirror/addon/hint/show-hint.js",
            "web_code_editor/static/lib/codemirror/addon/edit/matchbrackets.js",
            "web_code_editor/static/lib/codemirror/addon/selection/active-line.js",

            "web_code_editor/static/src/js/components/code_editor.js",
            "web_code_editor/static/src/js/fields/code_editor_field.js",

            # Xml
            "web_code_editor/static/src/xml/code_editor_templates.xml",
        ],
    },
    "installable": True,
    "application": False,
}
