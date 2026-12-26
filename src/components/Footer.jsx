import './css/Footer.css';

// The licences require the credits, and EDRDG wants its credit on every screen that shows the words.
function Footer() {
    return (
        <footer>
            <p>
                Author: Martin Racho. Questions or mistakes? <a href="https://github.com/mmracho/mmracho.github.io/issues">Tell me on GitHub</a>.
            </p>
            <p>
                Dictionary data: <a href="https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project">JMdict/EDICT</a> and <a href="https://www.edrdg.org/krad/kradinf.html">KRADFILE</a>,
                © <a href="https://www.edrdg.org/">EDRDG</a> (<a href="https://www.edrdg.org/edrdg/licence.html">licence</a>).
                JLPT word list: <a href="http://www.tanos.co.uk/jlpt/">Jonathan Waller</a> (<a href="http://www.tanos.co.uk/jlpt/sharing/">CC BY</a>), edited.
                Recordings: <a href="https://github.com/tofugu/japanese-vocabulary-pronunciation-audio">Tofugu and WaniKani</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>), volume and file size changed.
            </p>
        </footer>
    );
}

export default Footer;
