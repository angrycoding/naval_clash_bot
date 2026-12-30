import ReactDOM from 'react-dom/client';
import Application from './Application';
import './index.module.scss';
import Page from './components/Page/Page';
import TelegramApi from './utils/TelegramApi';
import i18n from './utils/i18n';
import selfUpdate from './utils/selfUpdate';
import Settings from '../../shared/Settings';

document.title = i18n('SITE_TITLE');

TelegramApi.expand();
TelegramApi.setHeaderColor(Settings.theme_color);
TelegramApi.enableClosingConfirmation();
setTimeout(selfUpdate, 1000 * 5);

ReactDOM.createRoot(
	document.getElementById('root') as HTMLElement
).render(
	<Page>
		<Application />
	</Page>
);