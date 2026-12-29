import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { complete, prepare } from './updates';

if (!await prepare()) {
    mount(App, { target: document.getElementById('app')! });
    complete();
}
