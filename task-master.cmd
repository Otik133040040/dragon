@echo off
rem Shortcut so "task-master ..." works in Command Prompt from this folder.
rem Calls the copy installed in this project (devDependency), not npx.
"%~dp0node_modules\.bin\task-master.cmd" %*
