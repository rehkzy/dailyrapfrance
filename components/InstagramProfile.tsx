/*
 * Les dernières publications d'un artiste, dans le cadre officiel d'Instagram (gratuit). Le cadre
 * est chargé directement, sans script : il s'affiche à tous les coups, et seulement quand on
 * arrive dessus. L'intérieur (fond blanc, textes) appartient à Instagram et ne se restyle pas ;
 * on soigne donc ce qu'il y a autour.
 */
export default function InstagramProfile({ handle, name }: { handle: string; name: string }) {
  return (
    <div className="igf">
      <iframe src={`https://www.instagram.com/${handle}/embed/`} title={`Dernières publications de ${name} sur Instagram`} loading="lazy" scrolling="no" allow="encrypted-media" referrerPolicy="strict-origin-when-cross-origin" />
    </div>
  );
}
