import './css/Footer.css';

function Footer() {
    return (
        <footer>
            <p>Author: Martin Racho</p>
            <p>Questions or mistakes? <a href="https://github.com/mmracho/mmracho.github.io/issues">Tell me on GitHub</a>.</p>
            <p>
                This site uses the <a href="https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project">JMdict/EDICT</a>, <a href="https://www.edrdg.org/wiki/index.php/KANJIDIC_Project">KANJIDIC</a> and <a href="https://www.edrdg.org/krad/kradinf.html">KRADFILE</a> dictionary files.
                These files are the property of the <a href="https://www.edrdg.org/">Electronic Dictionary Research and Development Group</a>,
                and are used in conformance with the Group's <a href="https://www.edrdg.org/edrdg/licence.html">licence</a>.
            </p>
            <p>
                JLPT data comes from <a href="http://www.tanos.co.uk/contact/">Jonathan Waller’s</a> <a href="http://www.tanos.co.uk/jlpt/">JLPT Resources</a> page.
            </p>
            <p>
                Word recordings by <a href="https://www.tofugu.com">Tofugu</a> and <a href="https://www.wanikani.com">WaniKani</a>,
                from their <a href="https://github.com/tofugu/japanese-vocabulary-pronunciation-audio">pronunciation audio</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Changed: even volume, smaller files.
            </p>
        </footer>
    );
}

export default Footer;
